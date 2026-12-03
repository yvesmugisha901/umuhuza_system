import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';

const router = Router();
// Profile, scope and permissions. The React sidebar and buttons are built from this.
router.get('/', authenticate, (req, res) => res.json({ user: req.user }));
export default router;
