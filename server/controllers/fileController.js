const fs = require('fs-extra');
const path = require('path');
const multer = require('multer');
const File = require('../models/File');

// Configure multer for file upload
const storage = multer.diskStorage({
    destination: async (req, file, cb) => {
        const category = getFileCategory(file.mimetype);
        const uploadDir = path.join(process.env.UPLOAD_PATH, category);
        
        // Create directory if it doesn't exist
        await fs.ensureDir(uploadDir);
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname);
        cb(null, uniqueName + ext);
    }
});

const fileFilter = (req, file, cb) => {
    const allowedTypes = {
        'image': ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
        'video': ['video/mp4', 'video/webm', 'video/quicktime'],
        'document': [
            'application/pdf',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/vnd.openxmlformats-officedocument.presentationml.presentation',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        ]
    };
    
    const isAllowed = Object.values(allowedTypes)
        .flat()
        .includes(file.mimetype);
    
    if (isAllowed) {
        cb(null, true);
    } else {
        cb(new Error('File type not allowed'), false);
    }
};

const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: parseInt(process.env.MAX_FILE_SIZE)
    }
}).single('file');

// Get file category from mimetype
function getFileCategory(mimetype) {
    if (mimetype.startsWith('image/')) return 'images';
    if (mimetype.startsWith('video/')) return 'videos';
    return 'documents';
}

// Upload file
exports.uploadFile = (req, res) => {
    upload(req, res, async (err) => {
        if (err) {
            if (err instanceof multer.MulterError) {
                if (err.code === 'LIMIT_FILE_SIZE') {
                    return res.status(400).json({ message: 'File too large. Maximum size is 100MB' });
                }
            }
            return res.status(400).json({ message: err.message });
        }
        
        if (!req.file) {
            return res.status(400).json({ message: 'No file uploaded' });
        }
        
        try {
            const category = getFileCategory(req.file.mimetype);
            const fileCategory = category === 'images' ? 'image' : 
                               category === 'videos' ? 'video' : 'document';
            
            const file = new File({
                filename: req.file.originalname,
                originalName: req.file.originalname,
                filepath: `uploads/${category}/${req.file.filename}`,
                size: req.file.size,
                category: fileCategory,
                extension: path.extname(req.file.originalname).substring(1),
                uploadedBy: req.user._id
            });
            
            await file.save();
            
            res.status(201).json({
                message: 'File uploaded successfully',
                file: {
                    _id: file._id,
                    filename: file.filename,
                    size: file.size,
                    category: file.category,
                    uploadedAt: file.uploadedAt,
                    filepath: file.filepath
                }
            });
        } catch (error) {
            console.error('File upload error:', error);
            res.status(500).json({ message: 'Server error' });
        }
    });
};

// Get all files
exports.getFiles = async (req, res) => {
    try {
        const files = await File.find({ isActive: true, uploadedBy: req.user._id })
            .sort({ uploadedAt: -1 });
        
        res.json({ files });
    } catch (error) {
        console.error('Get files error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// Delete file
exports.deleteFile = async (req, res) => {
    try {
        const file = await File.findOne({
            _id: req.params.id,
            uploadedBy: req.user._id,
            isActive: true
        });
        
        if (!file) {
            return res.status(404).json({ message: 'File not found' });
        }
        
        // Delete physical file
        const filePath = path.join(__dirname, '..', file.filepath);
        if (fs.existsSync(filePath)) {
            await fs.unlink(filePath);
        }
        
        // Mark as inactive in database
        file.isActive = false;
        await file.save();
        
        res.json({ message: 'File deleted successfully' });
    } catch (error) {
        console.error('Delete file error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};