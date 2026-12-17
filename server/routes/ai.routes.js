import express from 'express'
import { authenticate, isAdmin } from '../middlewares/authenticate.middleware.js'
import { chat } from '../controllers/ai.controller.js'
import { rateLimiter } from '../middlewares/rateLimit.middleware.js'

const router = express.Router()

router.post('/chat', authenticate, isAdmin, rateLimiter({ windowSeconds: 60, limit: 20, prefix: 'ai' }), chat)

export default router