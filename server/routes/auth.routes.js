import express from 'express'
import { authenticate } from '../middlewares/authenticate.middleware.js';
import { changePassword, checkEmailAvailability, checkPhoneAvailability, getUserInfo, login, logout, register, sendOtp } from '../controllers/auth.controller.js';
import validate from '../middlewares/validate.middleware.js';
import { changePasswordSchema, checkEmailSchema, checkPhoneSchema, loginSchema, registerOwnerSchema, sendOtpSchema } from '../validations/auth.validation.js';
import { rateLimiter } from '../middlewares/rateLimit.middleware.js';

const router = express.Router();
const authLimiter = rateLimiter({ windowSeconds: 15 * 60, limit: 15, prefix: 'auth' });

router.post('/check-phone',
    validate(checkPhoneSchema),
    checkPhoneAvailability
)

router.post('/check-email',
    validate(checkEmailSchema),
    checkEmailAvailability
)

router.post('/send-otp',
    authLimiter,
    validate(sendOtpSchema),
    sendOtp
)

router.post('/logout', logout)
router.get('/get-user-info', authenticate, getUserInfo)

router.post('/register',
    authLimiter,
    validate(registerOwnerSchema),
    register
)

router.post('/login', 
    authLimiter,
    validate(loginSchema), 
    login
)

router.patch('/change-password', 
    authenticate, 
    validate(changePasswordSchema), 
    changePassword
)

export default router