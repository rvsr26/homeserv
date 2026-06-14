const router = require('express').Router();
const passport = require('passport');
const { generateOAuthTokens } = require('../config/oauth');
const User = require('../models/User');
const logger = require('../config/logger');

const CLIENT_WEB_URL = process.env.CUSTOMER_WEB_URL || 'http://localhost:3000';

/**
 * @route   GET /api/auth/google
 * @desc    Initiate Google OAuth flow
 * @access  Public
 */
router.get('/google', passport.authenticate('google', {
  scope: ['profile', 'email'],
  session: false,
}));

/**
 * @route   GET /api/auth/google/callback
 * @desc    Handle OAuth callback — issue JWT and redirect
 * @access  Public
 */
router.get('/google/callback',
  passport.authenticate('google', { session: false, failureRedirect: `${CLIENT_WEB_URL}/auth/login?error=oauth_failed` }),
  async (req, res) => {
    try {
      const { accessToken, refreshToken } = generateOAuthTokens(req.user);

      // Save refresh token
      await User.findByIdAndUpdate(req.user._id, { refreshToken });

      // Set httpOnly cookie for refresh token
      res.cookie('refreshToken', refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      });

      // Redirect to frontend with access token in URL fragment (SPA-safe)
      res.redirect(`${CLIENT_WEB_URL}/auth/callback?token=${accessToken}&new=${req.user.createdAt === req.user.updatedAt}`);
    } catch (err) {
      logger.error(`[OAuth Callback] Error: ${err.message}`);
      res.redirect(`${CLIENT_WEB_URL}/auth/login?error=server_error`);
    }
  }
);

module.exports = router;


// Update: optimization and refinement

// Update: optimization and refinement