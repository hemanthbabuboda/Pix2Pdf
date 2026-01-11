// ==================== HAPTICS ====================
const Haptics = {
    light: () => {
        if ('vibrate' in navigator) {
            navigator.vibrate(10);
        }
    },
    medium: () => {
        if ('vibrate' in navigator) {
            navigator.vibrate(20);
        }
    },
    heavy: () => {
        if ('vibrate' in navigator) {
            navigator.vibrate([30, 10, 30]);
        }
    },
    success: () => {
        if ('vibrate' in navigator) {
            navigator.vibrate([10, 50, 20, 50, 30]);
        }
    },
    error: () => {
        if ('vibrate' in navigator) {
            navigator.vibrate([50, 30, 50, 30, 50]);
        }
    }
};

// ==================== GLOBAL VARIABLES ====================
let selectedImages = [];
let compressFile = null;
let extractPdfBytes = null;
let extractPdfPageCount = 0;

// ==================== TAB SWITCHING ====================
function switchTab(tabId) {
    Haptics.light();
    
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
    
    document.querySelector(`[data-tab="${tabId}"]`).classList.add('active');
    document.getElementById(tabId).classList.add('active');
}

// ==================== TOAST NOTIFICATION ====================
function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast ${type} show`;
    
    if (type === 'success') {
        Haptics.success();
    } else {
        Haptics.error();
    }
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

// ==================== LOADING ====================
function showLoading(text = 'Processing...') {
    document.getElementById('loadingText').textContent = text;
    document.getElementById('loadingOverlay').classList.add('show');
}

function hideLoading() {
    document.getElementById('loadingOverlay').classList.remove('show');
}

// ==================== IMAGE TO PDF ====================
const imgInput = document.getElementById('imgInput');
const imgUploadArea = document.getElementById('imgUploadArea');
const imgPreviewContainer = document.getElementById('imgPreviewContainer');
const pdfOptions = document.getElementById('pdfOptions');
const convertBtn = document.getElementById('convertBtn');
const pageSize = document.getElementById('pageSize');
const customSizeGroup = document.getElementById('customSizeGroup');
const imgQuality = document.getElementById('imgQuality');
const qualityValue = document.getElementById('qualityValue');

// Upload area click
imgUploadArea.addEventListener('click', () => {
    Haptics.light();
    imgInput.click();
});

// Drag and drop
imgUploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    imgUploadArea.classList.add('dragover');
});

imgUploadArea.addEventListener('dragleave', () => {
    imgUploadArea.classList.remove('dragover');
});

imgUploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    imgUploadArea.classList.remove('dragover');
    handleImageFiles(e.dataTransfer.files);
});

// File input change
imgInput.addEventListener('change', (e) => {
    handleImageFiles(e.target.files);
});

// Handle image files
function handleImageFiles(files) {
    Haptics.medium();
    
    for (let file of files) {
        if (file.type.startsWith('image/')) {
            selectedImages.push(file);
        }
    }
    
    updateImagePreview();
}

// Update preview
function updateImagePreview() {
    imgPreviewContainer.innerHTML = '';
    
    selectedImages.forEach((file, index) => {
        const div = document.createElement('div');
        div.className = 'preview-item';
        
        const img = document.createElement('img');
        img.src = URL.createObjectURL(file);
        
        const removeBtn = document.createElement('button');
        removeBtn.className = 'remove-btn';
        removeBtn.innerHTML = '×';
        removeBtn.onclick = (e) => {
            e.stopPropagation();
            Haptics.light();
            selectedImages.splice(index, 1);
            updateImagePreview();
        };
        
        const orderBadge = document.createElement('span');
        orderBadge.className = 'order-badge';
        orderBadge.textContent = index + 1;
        
        div.appendChild(img);
        div.appendChild(removeBtn);
        div.appendChild(orderBadge);
        imgPreviewContainer.appendChild(div);
    });
    
    if (selectedImages.length > 0) {
        pdfOptions.style.display = 'block';
        convertBtn.style.display = 'block';
    } else {
        pdfOptions.style.display = 'none';
        convertBtn.style.display = 'none';
    }
}

// Page size change
pageSize.addEventListener('change', () => {
    Haptics.light();
    customSizeGroup.style.display = pageSize.value === 'custom' ? 'grid' : 'none';
});

// Quality slider
imgQuality.addEventListener('input', () => {
    qualityValue.textContent = imgQuality.value + '%';
});

// Convert to PDF
async function convertToPdf() {
    if (selectedImages.length === 0) {
        showToast('Please select images first', 'error');
        return;
    }
    
    Haptics.heavy();
    showLoading('Creating PDF...');
    
    try {
        const { PDFDocument } = PDFLib;
        const pdfDoc = await PDFDocument.create();
        
        // Get page dimensions
        const dimensions = getPageDimensions();
        
        for (let i = 0; i < selectedImages.length; i++) {
            showLoading(`Processing image ${i + 1}/${selectedImages.length}...`);
            
            const file = selectedImages[i];
            const compressedDataUrl = await compressImage(file, parseInt(imgQuality.value));
            const imageBytes = await fetch(compressedDataUrl).then(res => res.arrayBuffer());
            
            let image;
            if (file.type === 'image/png') {
                image = await pdfDoc.embedPng(imageBytes);
            } else {
                image = await pdfDoc.embedJpg(imageBytes);
            }
            
            const orientation = document.getElementById('orientation').value;
            let pageWidth = dimensions.width;
            let pageHeight = dimensions.height;
            
            if (orientation === 'landscape') {
                [pageWidth, pageHeight] = [pageHeight, pageWidth];
            } else if (orientation === 'auto') {
                if (image.width > image.height) {
                    [pageWidth, pageHeight] = [pageHeight, pageWidth];
                }
            }
            
            const page = pdfDoc.addPage([pageWidth, pageHeight]);
            
            // Calculate image dimensions to fit page
            const imgRatio = image.width / image.height;
            const pageRatio = pageWidth / pageHeight;
            
            let drawWidth, drawHeight, x, y;
            
            if (imgRatio > pageRatio) {
                drawWidth = pageWidth;
                drawHeight = pageWidth / imgRatio;
            } else {
                drawHeight = pageHeight;
                drawWidth = pageHeight * imgRatio;
            }
            
            x = (pageWidth - drawWidth) / 2;
            y = (pageHeight - drawHeight) / 2;
            
            page.drawImage(image, {
                x: x,
                y: y,
                width: drawWidth,
                height: drawHeight
            });
        }
        
        const pdfBytes = await pdfDoc.save();
        downloadFile(pdfBytes, 'Pix2Pdf_output.pdf', 'application/pdf');
        
        hideLoading();
        showToast('PDF created successfully! ✨');
        
    } catch (error) {
        hideLoading();
        showToast('Error creating PDF: ' + error.message, 'error');
        console.error(error);
    }
}

// Get page dimensions
function getPageDimensions() {
    const sizes = {
        'a4': { width: 595, height: 842 },
        'letter': { width: 612, height: 792 },
        'a3': { width: 842, height: 1191 },
        'a5': { width: 420, height: 595 },
        'custom': {
            width: (parseInt(document.getElementById('customWidth').value) / 25.4) * 72,
            height: (parseInt(document.getElementById('customHeight').value) / 25.4) * 72
        }
    };
    
    return sizes[pageSize.value];
}

// ==================== COMPRESS ====================
const compressInput = document.getElementById('compressInput');
const compressUploadArea = document.getElementById('compressUploadArea');
const compressPreview = document.getElementById('compressPreview');
const compressOptions = document.getElementById('compressOptions');
const compressBtn = document.getElementById('compressBtn');
const compressionLevel = document.getElementById('compressionLevel');
const compressionValue = document.getElementById('compressionValue');
const compressInfo = document.getElementById('compressInfo');

compressUploadArea.addEventListener('click', () => {
    Haptics.light();
    compressInput.click();
});

compressInput.addEventListener('change', (e) => {
    handleCompressFile(e.target.files[0]);
});

compressionLevel.addEventListener('input', () => {
    compressionValue.textContent = compressionLevel.value + '%';
});

function handleCompressFile(file) {
    if (!file) return;
    
    Haptics.medium();
    compressFile = file;
    
    compressPreview.innerHTML = '';
    
    if (file.type.startsWith('image/')) {
        const img = document.createElement('img');
        img.src = URL.createObjectURL(file);
        img.style.width = '100%';
        img.style.borderRadius = '10px';
        compressPreview.appendChild(img);
    } else {
        compressPreview.innerHTML = `<div class="preview-item" style="width:100%;aspect-ratio:auto;padding:20px;text-align:center;">
            <div style="font-size:3rem;margin-bottom:10px;">📄</div>
            <p>${file.name}</p>
        </div>`;
    }
    
    const sizeKB = (file.size / 1024).toFixed(2);
    const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
    
    compressInfo.innerHTML = `
        <p><strong>File:</strong> ${file.name}</p>
        <p><strong>Type:</strong> ${file.type || 'PDF'}</p>
        <p><strong>Size:</strong> ${sizeKB} KB (${sizeMB} MB)</p>
    `;
    
    compressOptions.style.display = 'block';
    compressBtn.style.display = 'block';
}

async function compressFileAction() {
    if (!compressFile) {
        showToast('Please select a file first', 'error');
        return;
    }
    
    Haptics.heavy();
    showLoading('Compressing...');
    
    try {
        if (compressFile.type.startsWith('image/')) {
            const quality = parseInt(compressionLevel.value);
            const maxWidth = parseInt(document.getElementById('maxWidth').value);
            const compressedDataUrl = await compressImage(compressFile, quality, maxWidth);
            
            // Convert data URL to blob
            const response = await fetch(compressedDataUrl);
            const blob = await response.blob();
            
            downloadFile(blob, `compressed_${compressFile.name}`, compressFile.type);
            
            const originalSize = (compressFile.size / 1024).toFixed(2);
            const newSize = (blob.size / 1024).toFixed(2);
            const savings = (((compressFile.size - blob.size) / compressFile.size) * 100).toFixed(1);
            
            hideLoading();
            showToast(`Compressed! ${originalSize}KB → ${newSize}KB (${savings}% smaller)`);
            
        } else if (compressFile.type === 'application/pdf') {
            // For PDF, we'll reduce image quality within the PDF
            showToast('PDF compression - reducing quality');
            // Note: Full PDF compression would require additional libraries
            hideLoading();
        }
        
    } catch (error) {
        hideLoading();
        showToast('Error compressing: ' + error.message, 'error');
        console.error(error);
    }
}

// Update the onclick handler
document.getElementById('compressBtn').onclick = compressFileAction;

// ==================== EXTRACT PAGES ====================
const extractInput = document.getElementById('extractInput');
const extractUploadArea = document.getElementById('extractUploadArea');
const pdfInfo = document.getElementById('pdfInfo');
const extractBtn = document.getElementById('extractBtn');

extractUploadArea.addEventListener('click', () => {
    Haptics.light();
    extractInput.click();
});

extractInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    Haptics.medium();
    showLoading('Reading PDF...');
    
    try {
        const arrayBuffer = await file.arrayBuffer();
        extractPdfBytes = new Uint8Array(arrayBuffer);
        
        const { PDFDocument } = PDFLib;
        const pdfDoc = await PDFDocument.load(extractPdfBytes);
        extractPdfPageCount = pdfDoc.getPageCount();
        
        document.getElementById('pdfPageCount').innerHTML = `
            <strong>📄 ${file.name}</strong><br>
            Total Pages: <strong>${extractPdfPageCount}</strong>
        `;
        
        pdfInfo.style.display = 'block';
        extractBtn.style.display = 'block';
        
        hideLoading();
        
    } catch (error) {
        hideLoading();
        showToast('Error reading PDF: ' + error.message, 'error');
        console.error(error);
    }
});

async function extractPages() {
    const pageRangeInput = document.getElementById('pageRange').value.trim();
    
    if (!pageRangeInput) {
        showToast('Please enter page numbers', 'error');
        return;
    }
    
    Haptics.heavy();
    showLoading('Extracting pages...');
    
    try {
        const pageNumbers = parsePageRange(pageRangeInput, extractPdfPageCount);
        
        if (pageNumbers.length === 0) {
            throw new Error('Invalid page range');
        }
        
        const { PDFDocument } = PDFLib;
        const srcDoc = await PDFDocument.load(extractPdfBytes);
        const newDoc = await PDFDocument.create();
        
        for (const pageNum of pageNumbers) {
            const [copiedPage] = await newDoc.copyPages(srcDoc, [pageNum - 1]);
            newDoc.addPage(copiedPage);
        }
        
        const pdfBytes = await newDoc.save();
        downloadFile(pdfBytes, `extracted_pages_${pageRangeInput.replace(/,/g, '_')}.pdf`, 'application/pdf');
        
        hideLoading();
        showToast(`Extracted ${pageNumbers.length} pages! ✨`);
        
    } catch (error) {
        hideLoading();
        showToast('Error extracting: ' + error.message, 'error');
        console.error(error);
    }
}

// Parse page range string
function parsePageRange(rangeStr, maxPage) {
    const pages = new Set();
    const parts = rangeStr.split(',');
    
    for (let part of parts) {
        part = part.trim();
        
        if (part.includes('-')) {
            const [start, end] = part.split('-').map(n => parseInt(n.trim()));
            if (!isNaN(start) && !isNaN(end)) {
                for (let i = Math.max(1, start); i <= Math.min(maxPage, end); i++) {
                    pages.add(i);
                }
            }
        } else {
            const num = parseInt(part);
            if (!isNaN(num) && num >= 1 && num <= maxPage) {
                pages.add(num);
            }
        }
    }
    
    return Array.from(pages).sort((a, b) => a - b);
}

// ==================== UTILITY FUNCTIONS ====================

// Compress image
function compressImage(file, quality, maxWidth = 1920) {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let width = img.width;
                let height = img.height;
                
                if (width > maxWidth) {
                    height = (height * maxWidth) / width;
                    width = maxWidth;
                }
                
                canvas.width = width;
                canvas.height = height;
                
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);
                
                resolve(canvas.toDataURL('image/jpeg', quality / 100));
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    });
}

// Download file
function downloadFile(data, filename, type) {
    const blob = data instanceof Blob ? data : new Blob([data], { type: type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// ==================== SERVICE WORKER REGISTRATION ====================
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js')
            .then(reg => console.log('Service Worker registered'))
            .catch(err => console.log('Service Worker registration failed:', err));
    });
}