import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { config } from './config/index.js';
import { globalErrorHandler, notFoundHandler } from './middleware/globalErrorHandler.js';
import healthRoutes from './routes/healthRoutes.js';
import weddingRoutes from './routes/weddingRoutes.js';

const app = express();

app.use(helmet());
app.use(cors({
  origin: config.corsOrigin,
  credentials: true,
}));
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/api', healthRoutes);
app.use('/api/v1/weddings', weddingRoutes);

app.use(notFoundHandler);
app.use(globalErrorHandler);

export default app;