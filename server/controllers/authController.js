const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Create initial admin user if none exists
const createInitialUser = async () => {
    try {
        const userCount = await User.countDocuments();
        
        if (userCount === 0) {
            const adminUser = new User({
                username: 'uchendu',
                password: 'nnebuihe', // Will be hashed automatically
                role: 'admin'
            });
            
            await adminUser.save();
            console.log('Initial admin user created');
        }
    } catch (error) {
        console.error('Error creating initial user:', error);
    }
};

// Login
exports.login = async (req, res) => {
    try {
        const { username, password } = req.body;
        
        const user = await User.findOne({ username: username.toLowerCase(), isActive: true });
        
        if (!user) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }
        
        const isPasswordValid = await user.comparePassword(password);
        
        if (!isPasswordValid) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }
        
        const token = jwt.sign(
            { userId: user._id, username: user.username, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );
        
        res.json({
            token,
            user: {
                id: user._id,
                username: user.username,
                role: user.role
            }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// Verify token
exports.verifyToken = async (req, res) => {
    try {
        res.json({ valid: true, user: req.user });
    } catch (error) {
        res.status(401).json({ valid: false, message: 'Invalid token' });
    }
};

// Initialize
createInitialUser();