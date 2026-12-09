import User from '../models/User.js';
import Violation from '../models/Violation.js';
import jwt from 'jsonwebtoken';
import { logActivity } from '../services/activityLogger.js';

const AUTO_SUSPEND_CREDIBILITY_THRESHOLD = 20;

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET || 'fallback_secret', {
    expiresIn: '30d',
  });
};

export const registerUser = async (req, res) => {
  try {
    const { username, email, password, role } = req.body;

    const userExists = await User.findOne({ $or: [{ email }, { username }] });
    if (userExists) {
      await logActivity({
        req,
        username: username || 'unknown',
        email: email || '',
        action: 'signup_failed',
        details: { reason: 'User already exists' },
      });
      return res.status(400).json({ error: 'User already exists' });
    }

    const user = await User.create({
      username,
      email,
      password,
      role: role || 'user',
    });

    if (user) {
      await logActivity({
        req,
        user,
        action: 'signup',
        details: { role: user.role },
      });

      res.status(201).json({
        _id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
        credibilityScore: user.credibilityScore,
        token: generateToken(user._id),
      });
    } else {
      res.status(400).json({ error: 'Invalid user data' });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });

    // If no user with this email, return a generic error
    if (!user) {
      await logActivity({
        req,
        email: email || '',
        action: 'login_failed',
        details: { reason: 'User not found' },
      });
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Enforce automatic block when credibility is below threshold
    if (!user.isSuspended && user.credibilityScore < AUTO_SUSPEND_CREDIBILITY_THRESHOLD) {
      user.isSuspended = true;
      user.suspensionReason = `Account blocked: credibility score is below ${AUTO_SUSPEND_CREDIBILITY_THRESHOLD}.`;
      await user.save();
    }

    // Check suspension BEFORE password — suspended users get a clear, specific error
    if (user.isSuspended) {
      const reason = user.suspensionReason || `Account blocked: credibility score is below ${AUTO_SUSPEND_CREDIBILITY_THRESHOLD}.`;
      await logActivity({
        req,
        user,
        action: 'login_blocked',
        details: { reason },
      });
      return res.status(403).json({
        error: 'account_suspended',
        message: reason,
      });
    }

    // Now verify password
    if (!(await user.comparePassword(password))) {
      await logActivity({
        req,
        user,
        action: 'login_failed',
        details: { reason: 'Invalid password' },
      });
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    user.lastLoginAt = new Date();
    user.loginCount = (user.loginCount || 0) + 1;
    await user.save();

    await logActivity({
      req,
      user,
      action: 'login_success',
      details: { loginCount: user.loginCount, credibilityScore: user.credibilityScore },
    });

    res.json({
      _id: user._id,
      username: user.username,
      email: user.email,
      role: user.role,
      credibilityScore: user.credibilityScore,
      lastLoginAt: user.lastLoginAt,
      loginCount: user.loginCount,
      token: generateToken(user._id),
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    if (user) {
      const violationsCount = await Violation.countDocuments({ user: user._id });
      res.json({
        ...user.toObject(),
        violationsCount
      });
    } else {
      res.status(404).json({ error: 'User not found' });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
