import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import prisma from '../lib/prisma.js';
import { NotFoundError, ValidationError, ConflictError } from '../middleware/errorHandler.js';
import { constraintValidationService } from './constraintValidationService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OPTIMIZER_DIR = path.resolve(__dirname, '../../../optimizer');

function resolvePythonExecutable() {
  if (process.env.OPTIMIZER_PYTHON) {
    return process.env.OPTIMIZER_PYTHON;
  }
  const winVenv = path.join(OPTIMIZER_DIR, '.venv', 'Scripts', 'python.exe');
  if (fs.existsSync(winVenv)) {
    return winVenv;
  }
  const unixVenv = path.join(OPTIMIZER_DIR, '.venv', 'bin', 'python');
  if (fs.existsSync(unixVenv)) {
    return unixVenv;
  }
  return process.platform === 'win32' ? 'python' : 'python3';
}

function isTablePlacedAndValid(table, layout) {
  if (!layout || table.positionX === null || table.positionY === null) return false;
  const w = table.footprintWidth || 0;
  const h = table.shape === 'round' ? w : (table.footprintHeight || 0);
  if (w <= 0 || h <= 0 || (table.capacity || 0) <= 0) return false;

  const cx = table.positionX;
  const cy = table.positionY;
  if (table.shape === 'round') {
    const r = w / 2;
    return cx - r >= 0 && cy - r >= 0 && cx + r <= layout.width && cy + r <= layout.height;
  }
  const rad = ((table.rotation || 0) * Math.PI) / 180;
  const halfW = (Math.abs(w * Math.cos(rad)) + Math.abs(h * Math.sin(rad))) / 2;
  const halfH = (Math.abs(w * Math.sin(rad)) + Math.abs(h * Math.cos(rad))) / 2;
  return cx - halfW >= 0 && cy - halfH >= 0 && cx + halfW <= layout.width && cy + halfH <= layout.height;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function tableHasAccessibleRoute(table, entrances, routes) {
  if (entrances.length === 0 || routes.length === 0) return false;
  const tableRadius = (table.footprintWidth || 6) / 2;

  for (const route of routes) {
    let pts;
    try {
      pts = JSON.parse(route.pointsJson);
    } catch {
      continue;
    }
    if (!Array.isArray(pts) || pts.length < 2) continue;

    const routeHalfW = (route.width || 3) / 2;
    const nearEntrance = entrances.some((ent) => {
      const entCx = ent.x + ent.width / 2;
      const entCy = ent.y + ent.height / 2;
      const entRadius = Math.max(ent.width, ent.height) / 2;
      return pts.some((p) => dist(p.x, p.y, entCx, entCy) <= entRadius + routeHalfW + 3);
    });

    if (!nearEntrance) continue;

    const nearTable = pts.some(
      (p) => dist(p.x, p.y, table.positionX, table.positionY) <= tableRadius + routeHalfW + 3
    );
    if (nearTable) return true;
  }
  return false;
}

export function runPythonOptimizer(payload, { pythonBin, timeoutMs } = {}) {
  const exe = pythonBin || resolvePythonExecutable();
  const timeout = timeoutMs || parseInt(process.env.OPTIMIZER_TIMEOUT_MS || '15000', 10);

  return new Promise((resolve, reject) => {
    const child = spawn(exe, ['-m', 'src.solver'], {
      cwd: OPTIMIZER_DIR,
      shell: false,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill();
        reject(new Error(`Optimization timed out after ${timeout}ms`));
      }
    }, timeout);

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    child.on('error', (err) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(new Error(`Failed to start Python optimizer (${exe}): ${err.message}`));
      }
    });

    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (code !== 0) {
        reject(new Error(`Optimizer exited with code ${code}${stderr ? `: ${stderr.trim()}` : ''}`));
        return;
      }
      try {
        resolve(JSON.parse(stdout));
      } catch {
        reject(new Error('Optimizer returned invalid JSON output'));
      }
    });

    child.stdin.write(JSON.stringify(payload));
    child.stdin.end();
  });
}

export function verifySolverResult(result, eligibleGuests, eligibleTables, constraints) {
  if (!result || !['OPTIMAL', 'FEASIBLE'].includes(result.status)) {
    return;
  }
  const assignments = result.assignments || [];
  const guestIds = new Set(eligibleGuests.map((g) => g.id));
  const tableMap = new Map(eligibleTables.map((t) => [t.id, t]));
  const assignedGuests = new Map();
  const tableCounts = new Map();

  for (const a of assignments) {
    if (!guestIds.has(a.guestId)) {
      throw new ValidationError(`Optimizer assigned unknown or ineligible guest ${a.guestId}`);
    }
    if (assignedGuests.has(a.guestId)) {
      throw new ValidationError(`Optimizer assigned guest ${a.guestId} more than once`);
    }
    const table = tableMap.get(a.tableId);
    if (!table) {
      throw new ValidationError(`Optimizer assigned guest to invalid table ${a.tableId}`);
    }
    assignedGuests.set(a.guestId, a.tableId);
    tableCounts.set(a.tableId, (tableCounts.get(a.tableId) || 0) + 1);
  }

  if (assignedGuests.size !== eligibleGuests.length) {
    throw new ValidationError('Optimizer did not assign every eligible guest');
  }

  for (const [tid, count] of tableCounts.entries()) {
    const cap = tableMap.get(tid).capacity;
    if (count > cap) {
      throw new ValidationError(`Table ${tableMap.get(tid).name} exceeded capacity (${count}/${cap})`);
    }
  }

  for (const c of constraints) {
    const ids = c.guestIds.filter((id) => assignedGuests.has(id));
    if (ids.length < 2) continue;
    if (c.type === 'MUST_SIT_TOGETHER') {
      const firstTable = assignedGuests.get(ids[0]);
      if (ids.some((id) => assignedGuests.get(id) !== firstTable)) {
        throw new ValidationError(`Hard constraint "${c.name}" (MUST_SIT_TOGETHER) violated`);
      }
    } else if (c.type === 'MUST_NOT_SIT_TOGETHER') {
      const seen = new Set();
      for (const id of ids) {
        const tid = assignedGuests.get(id);
        if (seen.has(tid)) {
          throw new ValidationError(`Hard constraint "${c.name}" (MUST_NOT_SIT_TOGETHER) violated`);
        }
        seen.add(tid);
      }
    }
  }
}

export const seatingOptimizationService = {
  async prepareOptimizationInput(weddingId, includePending = false) {
    const wedding = await prisma.wedding.findUnique({ where: { id: weddingId } });
    if (!wedding) {
      throw new NotFoundError('Wedding');
    }

    const [guests, tables, layout, rawConstraints] = await Promise.all([
      prisma.guest.findMany({
        where: { weddingId },
        orderBy: { fullName: 'asc' },
      }),
      prisma.table.findMany({
        where: { weddingId },
        orderBy: { name: 'asc' },
      }),
      prisma.venueLayout.findUnique({
        where: { weddingId },
        include: { zones: true, objects: true, routes: true },
      }),
      prisma.seatingConstraint.findMany({
        where: { weddingId },
        include: { members: true },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    const eligibleGuests = guests.filter((g) => {
      if (g.rsvpStatus === 'CONFIRMED') return true;
      if (g.rsvpStatus === 'PENDING' && includePending) return true;
      return false;
    });

    const excludedGuestIds = new Set(
      guests.filter((g) => !eligibleGuests.some((eg) => eg.id === g.id)).map((g) => g.id)
    );

    const zonesByName = new Map((layout?.zones || []).map((z) => [z.name, z]));
    const entrances = (layout?.objects || []).filter((o) => o.type === 'ENTRANCE');
    const routes = layout?.routes || [];

    const eligibleTables = tables
      .filter((t) => isTablePlacedAndValid(t, layout))
      .map((t) => {
        const zone = t.zone ? zonesByName.get(t.zone) : null;
        return {
          id: t.id,
          name: t.name,
          capacity: t.capacity,
          zone: t.zone,
          isAccessibleZone: zone?.type === 'ACCESSIBLE',
          isWarmZone: zone?.type === 'WARM',
          hasAccessibleRoute: tableHasAccessibleRoute(t, entrances, routes),
        };
      });

    const warnings = [];
    const constraints = rawConstraints.map((c) => {
      const allIds = c.members.map((m) => m.guestId);
      const activeIds = allIds.filter((id) => !excludedGuestIds.has(id));
      if (activeIds.length < allIds.length) {
        warnings.push(
          `Rule "${c.name}" includes ${allIds.length - activeIds.length} excluded (declined or pending) guest(s) who will not be seated.`
        );
      }
      return {
        id: c.id,
        name: c.name,
        type: c.type,
        guestIds: activeIds,
      };
    });

    const payload = {
      guests: eligibleGuests.map((g) => ({
        id: g.id,
        fullName: g.fullName,
        requiresWheelchairAccess: g.requiresWheelchairAccess,
        requiresAccessibleRoute: g.requiresAccessibleRoute,
        prefersWarmZone: g.prefersWarmZone,
      })),
      tables: eligibleTables,
      constraints,
    };

    const snapshotHash = crypto
      .createHash('sha256')
      .update(JSON.stringify({ includePending, payload }))
      .digest('hex');

    return {
      wedding,
      allGuests: guests,
      eligibleGuests,
      eligibleTables,
      layout,
      constraints,
      warnings,
      payload,
      snapshotHash,
    };
  },

  async runPreflightChecks(prepared, weddingId) {
    const reasons = [];
    if (!prepared.layout) {
      reasons.push('No venue layout has been created for this wedding.');
    }
    if (prepared.eligibleTables.length === 0) {
      reasons.push('No placed tables with valid dimensions are available on the floor plan.');
    }
    const totalCap = prepared.eligibleTables.reduce((s, t) => s + t.capacity, 0);
    if (prepared.eligibleGuests.length > totalCap) {
      reasons.push(
        `Total placed table capacity (${totalCap}) is less than eligible guests (${prepared.eligibleGuests.length}).`
      );
    }

    const wheelchairGuests = prepared.eligibleGuests.filter((g) => g.requiresWheelchairAccess);
    if (wheelchairGuests.length > 0 && !prepared.eligibleTables.some((t) => t.isAccessibleZone)) {
      reasons.push(
        `${wheelchairGuests.length} guest(s) require wheelchair-accessible seating, but no placed table is in an ACCESSIBLE zone.`
      );
    }

    const routeGuests = prepared.eligibleGuests.filter((g) => g.requiresAccessibleRoute);
    if (routeGuests.length > 0 && !prepared.eligibleTables.some((t) => t.hasAccessibleRoute)) {
      reasons.push(
        `${routeGuests.length} guest(s) require an accessible route, but no placed table connects to an entrance via a saved accessible route.`
      );
    }

    const validation = await constraintValidationService.validateConstraints(weddingId);
    for (const err of validation.errors) {
      reasons.push(err.description);
    }

    return reasons;
  },

  async optimize(weddingId, { includePending = false } = {}, runner = runPythonOptimizer) {
    const prepared = await this.prepareOptimizationInput(weddingId, includePending);
    const preflightReasons = await this.runPreflightChecks(prepared, weddingId);

    let result;
    if (preflightReasons.length > 0) {
      result = {
        status: 'INFEASIBLE',
        assignments: [],
        metrics: {
          guestCount: prepared.eligibleGuests.length,
          seatedGuestCount: 0,
          tablesUsed: 0,
          unusedTables: prepared.eligibleTables.length,
          totalCapacity: prepared.eligibleTables.reduce((s, t) => s + t.capacity, 0),
          occupiedCapacity: 0,
          softPreferencesSatisfied: 0,
          totalSoftPreferences: prepared.constraints.filter((c) => c.type.startsWith('PREFER_')).length,
          objectiveScore: 0,
        },
        warnings: prepared.warnings,
        infeasibilityReasons: preflightReasons,
      };
    } else {
      result = await runner(prepared.payload);
      result.warnings = [...prepared.warnings, ...(result.warnings || [])];
      if (result.status === 'INFEASIBLE') {
        result.infeasibilityReasons = [
          'The CP-SAT solver could not find a seating arrangement satisfying all hard constraints and capacities simultaneously.',
        ];
      } else {
        verifySolverResult(result, prepared.eligibleGuests, prepared.eligibleTables, prepared.constraints);
        result.infeasibilityReasons = [];
      }
    }

    const run = await prisma.optimizationRun.create({
      data: {
        weddingId,
        status: result.status,
        includePending,
        inputSnapshotHash: prepared.snapshotHash,
        resultJson: JSON.stringify(result.assignments || []),
        metricsJson: JSON.stringify(result.metrics || {}),
        warningsJson: JSON.stringify({
          warnings: result.warnings || [],
          infeasibilityReasons: result.infeasibilityReasons || [],
        }),
      },
    });

    return {
      runId: run.id,
      weddingId,
      status: run.status,
      includePending: run.includePending,
      assignments: result.assignments || [],
      metrics: result.metrics || {},
      warnings: result.warnings || [],
      infeasibilityReasons: result.infeasibilityReasons || [],
      applied: run.applied,
      createdAt: run.createdAt,
    };
  },

  async getRun(weddingId, runId) {
    const run = await prisma.optimizationRun.findFirst({
      where: { id: runId, weddingId },
    });
    if (!run) {
      throw new NotFoundError('Optimization run');
    }
    const warnObj = JSON.parse(run.warningsJson);
    return {
      runId: run.id,
      weddingId: run.weddingId,
      status: run.status,
      includePending: run.includePending,
      assignments: JSON.parse(run.resultJson),
      metrics: JSON.parse(run.metricsJson),
      warnings: warnObj.warnings || [],
      infeasibilityReasons: warnObj.infeasibilityReasons || [],
      applied: run.applied,
      appliedAt: run.appliedAt,
      createdAt: run.createdAt,
    };
  },

  async applyRun(weddingId, runId) {
    const run = await prisma.optimizationRun.findFirst({
      where: { id: runId, weddingId },
    });
    if (!run) {
      throw new NotFoundError('Optimization run');
    }
    if (run.applied) {
      throw new ConflictError('This optimization run has already been applied.');
    }
    if (!['OPTIMAL', 'FEASIBLE'].includes(run.status)) {
      throw new ValidationError(`Cannot apply an optimization run with status "${run.status}".`);
    }

    const prepared = await this.prepareOptimizationInput(weddingId, run.includePending);
    if (prepared.snapshotHash !== run.inputSnapshotHash) {
      throw new ConflictError(
        'Wedding guests, tables, constraints, or venue layout changed after this optimization run. Please generate a new seating plan.'
      );
    }

    const assignments = JSON.parse(run.resultJson);
    const includedGuestIds = assignments.map((a) => a.guestId);

    await prisma.$transaction(async (tx) => {
      if (includedGuestIds.length > 0) {
        await tx.seatingAssignment.deleteMany({
          where: { guestId: { in: includedGuestIds } },
        });
        await tx.seatingAssignment.createMany({
          data: assignments.map((a) => ({
            guestId: a.guestId,
            tableId: a.tableId,
          })),
        });
      }

      await tx.optimizationRun.update({
        where: { id: runId },
        data: { applied: true, appliedAt: new Date() },
      });
    });

    return {
      runId,
      applied: true,
      assignedCount: assignments.length,
    };
  },
};
