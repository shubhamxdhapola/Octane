import 'dotenv/config'
import express from 'express'
import connectDB from './configs/connectDB.js';
import cors from 'cors'
import cookieParser from 'cookie-parser';
import authRoutes from './routes/auth.routes.js'
import userRoutes from './routes/user.routes.js'
import tankRoutes from './routes/tank.routes.js'
import fuelPriceRoutes from './routes/fuel.price.route.js'
import machineRoutes from './routes/machine.routes.js'
import shiftRoutes from './routes/shift.routes.js'
import reportRoutes from './routes/report.routes.js'
import dashboardRoutes from './routes/dashboard.routes.js'
import aiRoutes from './routes/ai.routes.js'
import petrolPumpRoutes from './routes/petrol.pump.routes.js'
import { rateLimiter } from './middlewares/rateLimit.middleware.js'

const app = express();
const PORT = process.env.PORT

app.set('trust proxy', 1);

app.use(express.json());
app.use(cookieParser())
app.use(cors({
    origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        const isVercel = origin.endsWith('.vercel.app');
        const isLocalhost = origin.includes('localhost') || origin.includes('127.0.0.1');
        const isClientUrl = process.env.CLIENT_URL && (origin === process.env.CLIENT_URL.replace(/\/$/, "") || origin === process.env.CLIENT_URL);

        if (isVercel || isLocalhost || isClientUrl) {
            callback(null, true);
        } else {
            callback(null, false);
        }
    },
    credentials: true
}))

app.use('/api', rateLimiter({ windowSeconds: 60, limit: 100, prefix: 'api' }));

app.get('/api', (req, res) => {
    return res.status(200).json({ message: "Welcome to Octane" })
})

app.use('/api/auth', authRoutes)
app.use('/api/users', userRoutes)
app.use('/api/tanks', tankRoutes)
app.use('/api/fuel-prices', fuelPriceRoutes)
app.use('/api/machines', machineRoutes)
app.use('/api/shifts', shiftRoutes)
app.use('/api/reports', reportRoutes)
app.use('/api/dashboard', dashboardRoutes)
app.use('/api/ai', aiRoutes)
app.use('/api/petrol-pump', petrolPumpRoutes)

app.use((req, res) => {
    return res.status(404).json({
        message: "Route not found"
    })
})

async function startServer() {
    try {
        await connectDB();
        app.listen(PORT, () => {
            console.log(`Server is running at PORT: ${PORT}`)
        })
    } catch (error) {
        console.error("Failed to start server:", error);
        process.exit(1);
    }
}

startServer();
