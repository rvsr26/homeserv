const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const logger = require('./logger');

const clientID = process.env.GOOGLE_CLIENT_ID || 'placeholder-google-client-id';
const clientSecret = process.env.GOOGLE_CLIENT_SECRET || 'placeholder-google-client-secret';
const callbackURL = process.env.GOOGLE_CALLBACK_URL || 'http://localhost:5000/api/oauth/google/callback';

passport.use(
  new GoogleStrategy(
    { clientID, clientSecret, callbackURL },
    async (_accessToken, _refreshToken, profile, done) => {
      try {
        const email = profile.emails?.[0]?.value;
        let user = await User.findOne({ $or: [{ googleId: profile.id }, ...(email ? [{ email }] : [])] });
        if (!user) {
          user = await User.create({
            name: profile.displayName || 'Google User',
            email,
            googleId: profile.id,
            phone: `g_${profile.id.slice(0, 12)}`,
            isVerified: true,
          });
        }
        return done(null, user);
      } catch (err) {
        logger.error(`[OAuth] Google strategy error: ${err.message}`);
        return done(err, null);
      }
    }
  )
);

/**
 * Issue access and refresh JWT tokens for an OAuth-authenticated user.
 */
const generateOAuthTokens = (user) => {
  const accessToken = jwt.sign(
    { id: user._id, role: user.role, actorType: 'user' },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: process.env.JWT_ACCESS_EXPIRE || '15m' }
  );
  const refreshToken = jwt.sign(
    { id: user._id, actorType: 'user' },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRE || '7d' }
  );
  return { accessToken, refreshToken };
};

module.exports = { generateOAuthTokens };
