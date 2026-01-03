// Configuration
const API_BASE_URL = window.location.origin + '/api';
let currentToken = null;
let currentFile = null;

// DOM Elements
const loginScreen = document.getElementById('loginScreen');
const galleryScreen = document.getElementById('galleryScreen');
const loginForm = document.getElementById('loginForm');
const errorAlert = document.getElementById('errorAlert');
const fileUpload = document.getElementById('fileUpload');
const uploadText = document.getElementById('uploadText');
const uploadSpinner = document.getElementById('uploadSpinner');
const previewModal = new bootstrap.Modal(document.getElementById('previewModal'));

// Initialize
document.addEventListener('DOMContentLoaded', function() {
    // Check if user is already logged in
    const token = localStorage.getItem('familyToken');
    if (token) {
        currentToken = token;
        verifyToken();
    }

    // Setup file upload
    if (fileUpload) {
        fileUpload.addEventListener('change', handleFileUpload);
    }
    
    // Setup login form
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }

    // Setup preview modal delete button
    document.getElementById('deletePreviewBtn').addEventListener('click', deleteCurrentFile);
});

// Verify token
async function verifyToken() {
    try {
        showLoading(true);
        const response = await fetch(`${API_BASE_URL}/auth/verify`, {
            headers: {
                'Authorization': `Bearer ${currentToken}`
            }
        });
        
        if (response.ok) {
            showGallery();
            loadFiles();
        } else {
            localStorage.removeItem('familyToken');
            currentToken = null;
            showLogin();
        }
    } catch (error) {
        console.error('Token verification failed:', error);
        showLogin();
    } finally {
        showLoading(false);
    }
}

// Login Handler
async function handleLogin(e) {
    e.preventDefault();
    
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;
    const loginText = document.getElementById('loginText');
    const loginSpinner = document.getElementById('loginSpinner');
    
    loginText.textContent = 'Verifying...';
    loginSpinner.classList.remove('d-none');
    errorAlert.classList.add('d-none');
    
    try {
        const response = await fetch(`${API_BASE_URL}/auth/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ username, password })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            currentToken = data.token;
            localStorage.setItem('familyToken', currentToken);
            
            showToast('Welcome to the Family Gallery!', 'success');
            showGallery();
            loadFiles();
        } else {
            errorAlert.textContent = data.message || 'Invalid credentials';
            errorAlert.classList.remove('d-none');
            loginText.textContent = 'Enter Family Gallery';
        }
    } catch (error) {
        errorAlert.textContent = 'Network error. Please try again.';
        errorAlert.classList.remove('d-none');
        loginText.textContent = 'Enter Family Gallery';
    }
    
    loginSpinner.classList.add('d-none');
}

// File upload handler
async function handleFileUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    
    // Validate file size (100MB max)
    if (file.size > 100 * 1024 * 1024) {
        showToast('File too large. Maximum size is 100MB.', 'error');
        return;
    }
    
    uploadText.textContent = 'Uploading...';
    uploadSpinner.classList.remove('d-none');
    
    const formData = new FormData();
    formData.append('file', file);
    
    try {
        const response = await fetch(`${API_BASE_URL}/files/upload`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${currentToken}`
            },
            body: formData
        });
        
        const data = await response.json();
        
        if (response.ok) {
            showToast(`Successfully uploaded ${file.name}`, 'success');
            loadFiles();
        } else {
            showToast(data.message || 'Upload failed', 'error');
        }
    } catch (error) {
        showToast('Upload failed: ' + error.message, 'error');
    } finally {
        uploadText.textContent = 'Upload File';
        uploadSpinner.classList.add('d-none');
        e.target.value = '';
    }
}

// Load files from backend
async function loadFiles() {
    try {
        showLoading(true);
        const response = await fetch(`${API_BASE_URL}/files`, {
            headers: {
                'Authorization': `Bearer ${currentToken}`
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            renderFiles(data.files || []);
        } else {
            showToast('Failed to load files', 'error');
        }
    } catch (error) {
        console.error('Error loading files:', error);
        showToast('Network error loading files', 'error');
    } finally {
        showLoading(false);
    }
}

// Render files
function renderFiles(files) {
    // Group files by category
    const groupedFiles = {
        images: [],
        videos: [],
        documents: []
    };
    
    files.forEach(file => {
        if (file.category === 'image') {
            groupedFiles.images.push(file);
        } else if (file.category === 'video') {
            groupedFiles.videos.push(file);
        } else {
            groupedFiles.documents.push(file);
        }
    });
    
    // Update counts
    updateFileCounts(groupedFiles);
    
    // Render each category
    renderCategoryFiles('images', groupedFiles.images);
    renderCategoryFiles('videos', groupedFiles.videos);
    renderCategoryFiles('documents', groupedFiles.documents);
}

// Render files for a specific category
function renderCategoryFiles(category, files) {
    const container = document.getElementById(`${category}Grid`);
    const emptyState = document.getElementById(`no${category.charAt(0).toUpperCase() + category.slice(1)}`);
    
    if (!container) return;
    
    container.innerHTML = '';
    
    if (files.length === 0) {
        if (emptyState) emptyState.classList.remove('d-none');
        return;
    }
    
    if (emptyState) emptyState.classList.add('d-none');
    
    files.forEach((file, index) => {
        const col = document.createElement('div');
        col.className = 'col-md-3 col-sm-6';
        col.style.animationDelay = `${index * 50}ms`;
        
        const thumbnail = getFileThumbnail(file);
        const fileSize = formatFileSize(file.size);
        const uploadDate = formatDate(file.uploadedAt || file.createdAt);
        
        col.innerHTML = `
            <div class="file-card fade-up">
                <div class="file-thumbnail" onclick="previewFile('${file._id}', '${category}')">
                    ${thumbnail}
                    <div class="overlay">
                        <i class="fas fa-eye"></i>
                    </div>
                </div>
                <div class="file-info">
                    <div class="file-name" title="${file.filename || file.originalName}">
                        ${file.filename || file.originalName}
                    </div>
                    <div class="file-meta">
                        ${fileSize} • ${uploadDate}
                    </div>
                </div>
                <div class="file-actions">
                    <button class="btn btn-sm btn-outline-secondary" onclick="deleteFile('${file._id}', event)">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        `;
        
        container.appendChild(col);
    });
}

// Get file thumbnail
function getFileThumbnail(file) {
    if (file.category === 'image' && file.filepath) {
        // Use the uploaded file path
        return `<img src="${window.location.origin}/${file.filepath}" alt="${file.filename}" 
                onerror="this.onerror=null; this.parentElement.innerHTML='<i class=\\'fas fa-image file-icon\\'></i>';">`;
    }
    
    // Show icon for other file types
    if (file.category === 'video') {
        return '<i class="fas fa-video file-icon" style="color: #e74c3c;"></i>';
    }
    
    // Documents
    const ext = (file.filename || file.originalName).split('.').pop().toLowerCase();
    let icon = '<i class="fas fa-file file-icon default-icon"></i>';
    
    if (ext === 'pdf') icon = '<i class="fas fa-file-pdf file-icon pdf-icon"></i>';
    else if (['doc', 'docx'].includes(ext)) icon = '<i class="fas fa-file-word file-icon doc-icon"></i>';
    else if (['ppt', 'pptx'].includes(ext)) icon = '<i class="fas fa-file-powerpoint file-icon ppt-icon"></i>';
    else if (['xls', 'xlsx'].includes(ext)) icon = '<i class="fas fa-file-excel file-icon xls-icon"></i>';
    
    return icon;
}

// Update file counts
function updateFileCounts(files) {
    const imageCount = document.getElementById('imageCount');
    const videoCount = document.getElementById('videoCount');
    const docCount = document.getElementById('docCount');
    
    if (imageCount) imageCount.textContent = files.images.length;
    if (videoCount) videoCount.textContent = files.videos.length;
    if (docCount) docCount.textContent = files.documents.length;
}

// Delete file
async function deleteFile(fileId, event) {
    if (event) event.stopPropagation();
    
    if (!confirm('Are you sure you want to delete this file?')) return;
    
    try {
        const response = await fetch(`${API_BASE_URL}/files/${fileId}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${currentToken}`
            }
        });
        
        if (response.ok) {
            showToast('File deleted successfully', 'success');
            loadFiles();
        } else {
            const data = await response.json();
            showToast(data.message || 'Delete failed', 'error');
        }
    } catch (error) {
        showToast('Delete failed: ' + error.message, 'error');
    }
}

// Preview file
async function previewFile(fileId, category) {
    try {
        const response = await fetch(`${API_BASE_URL}/files`, {
            headers: {
                'Authorization': `Bearer ${currentToken}`
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            const file = data.files.find(f => f._id === fileId);
            
            if (file) {
                currentFile = file;
                showPreview(file);
            }
        }
    } catch (error) {
        console.error('Error loading file for preview:', error);
    }
}

// Show preview modal
function showPreview(file) {
    const title = document.getElementById('previewTitle');
    const content = document.getElementById('previewContent');
    const downloadBtn = document.getElementById('downloadBtn');
    
    title.textContent = file.filename || file.originalName;
    content.innerHTML = '';
    
    if (file.category === 'image') {
        content.innerHTML = `<img src="${window.location.origin}/${file.filepath}" alt="${file.filename}" class="img-fluid">`;
    } else if (file.category === 'video') {
        content.innerHTML = `
            <video controls class="w-100">
                <source src="${window.location.origin}/${file.filepath}" type="video/mp4">
                Your browser does not support the video tag.
            </video>
        `;
    } else {
        content.innerHTML = `
            <div class="py-5">
                <div class="display-1 mb-4">
                    ${getFileThumbnail(file)}
                </div>
                <p class="text-muted">Preview not available for this file type.</p>
            </div>
        `;
    }
    
    // Setup download button
    downloadBtn.href = `${window.location.origin}/${file.filepath}`;
    downloadBtn.download = file.filename || file.originalName;
    
    previewModal.show();
}

// Delete current file in preview
async function deleteCurrentFile() {
    if (!currentFile || !confirm('Are you sure you want to delete this file?')) return;
    
    try {
        const response = await fetch(`${API_BASE_URL}/files/${currentFile._id}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${currentToken}`
            }
        });
        
        if (response.ok) {
            showToast('File deleted successfully', 'success');
            previewModal.hide();
            loadFiles();
            currentFile = null;
        } else {
            const data = await response.json();
            showToast(data.message || 'Delete failed', 'error');
        }
    } catch (error) {
        showToast('Delete failed: ' + error.message, 'error');
    }
}

// Format file size
function formatFileSize(bytes) {
    if (!bytes) return '0 B';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

// Format date
function formatDate(dateString) {
    if (!dateString) return 'Unknown';
    
    try {
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return 'Invalid date';
        
        const now = new Date();
        const diffMs = now - date;
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
        
        if (diffDays === 0) return 'Today';
        if (diffDays === 1) return 'Yesterday';
        if (diffDays < 7) return diffDays + ' days ago';
        if (diffDays < 30) return Math.floor(diffDays / 7) + ' weeks ago';
        
        return date.toLocaleDateString();
    } catch (error) {
        return 'Unknown';
    }
}

// Show gallery screen
function showGallery() {
    if (loginScreen) loginScreen.classList.add('d-none');
    if (galleryScreen) galleryScreen.classList.remove('d-none');
}

// Show login screen
function showLogin() {
    if (loginScreen) loginScreen.classList.remove('d-none');
    if (galleryScreen) galleryScreen.classList.add('d-none');
}

// Logout function
function logout() {
    localStorage.removeItem('familyToken');
    currentToken = null;
    currentFile = null;
    showLogin();
    
    // Reset login form
    if (loginForm) {
        loginForm.reset();
        errorAlert.classList.add('d-none');
        document.getElementById('loginText').textContent = 'Enter Family Gallery';
    }
}

// Show loading spinner
function showLoading(show) {
    let spinner = document.getElementById('globalSpinner');
    
    if (!spinner && show) {
        spinner = document.createElement('div');
        spinner.id = 'globalSpinner';
        spinner.className = 'spinner-container';
        spinner.innerHTML = `
            <div class="spinner-border text-primary" style="width: 3rem; height: 3rem;" role="status">
                <span class="visually-hidden">Loading...</span>
            </div>
        `;
        document.body.appendChild(spinner);
    } else if (spinner && !show) {
        document.body.removeChild(spinner);
    }
}

// Show toast notification
function showToast(message, type = 'info') {
    // Create toast container if it doesn't exist
    let toastContainer = document.querySelector('.toast-container');
    if (!toastContainer) {
        toastContainer = document.createElement('div');
        toastContainer.className = 'toast-container';
        document.body.appendChild(toastContainer);
    }
    
    const toastId = 'toast-' + Date.now();
    const bgClass = type === 'error' ? 'bg-danger' : 
                    type === 'success' ? 'bg-success' : 'bg-info';
    
    const toast = document.createElement('div');
    toast.id = toastId;
    toast.className = `toast align-items-center text-white ${bgClass} border-0`;
    toast.setAttribute('role', 'alert');
    toast.innerHTML = `
        <div class="d-flex">
            <div class="toast-body">${message}</div>
            <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
        </div>
    `;
    
    toastContainer.appendChild(toast);
    
    const bsToast = new bootstrap.Toast(toast, { delay: 3000 });
    bsToast.show();
    
    toast.addEventListener('hidden.bs.toast', () => {
        toast.remove();
    });
}

// Handle API errors globally
window.addEventListener('unhandledrejection', function(event) {
    if (event.reason && event.reason.message) {
        showToast('Error: ' + event.reason.message, 'error');
    }
});

// Export functions for HTML onclick
window.previewFile = previewFile;
window.deleteFile = deleteFile;
window.logout = logout;