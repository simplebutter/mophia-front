import * as TossWebFramework from '@apps-in-toss/web-framework';

class ImageProcessor {
    constructor() {
        this.webFramework = TossWebFramework;
        this.selectedFile = null;
        this.processedImageUrl = null;
        this.initializeElements();
        this.bindEvents();
        this.initializeWebFramework();
    }

    initializeElements() {
        this.cameraBtn = document.getElementById('cameraBtn');
        this.galleryBtn = document.getElementById('galleryBtn');
        this.fileInput = document.getElementById('fileInput');
        this.galleryInput = document.getElementById('galleryInput');
        this.previewSection = document.getElementById('previewSection');
        this.previewImage = document.getElementById('previewImage');
        this.processBtn = document.getElementById('processBtn');
        this.processingSection = document.getElementById('processingSection');
        this.resultSection = document.getElementById('resultSection');
        this.resultImage = document.getElementById('resultImage');
        this.saveBtn = document.getElementById('saveBtn');
        this.toast = document.getElementById('toast');
    }

    bindEvents() {
        this.cameraBtn.addEventListener('click', () => this.openCamera());
        this.galleryBtn.addEventListener('click', () => this.openGallery());
        this.fileInput.addEventListener('change', (e) => this.handleFileSelect(e));
        this.galleryInput.addEventListener('change', (e) => this.handleFileSelect(e));
        this.processBtn.addEventListener('click', () => this.processImage());
        this.saveBtn.addEventListener('click', () => this.saveImage());
    }

    async initializeWebFramework() {
        try {
            // 토스 웹 프레임워크는 별도 초기화가 필요 없음
            console.log('토스 웹 프레임워크 로드 완료');
        } catch (error) {
            console.error('웹 프레임워크 로드 실패:', error);
            // 토스 앱이 아닌 환경에서도 동작하도록 fallback
        }
    }

    async openCamera() {
        try {
            // 토스 인앱에서 카메라 API 사용
            if (this.webFramework && this.webFramework.openCamera) {
                const result = await this.webFramework.openCamera({
                    quality: 0.8
                });
                
                if (result) {
                    this.displayPreview(result);
                    this.selectedFile = await this.urlToFile(result, 'camera-photo.jpg');
                }
            } else {
                // Fallback: 일반 웹에서 카메라 사용
                this.fileInput.click();
            }
        } catch (error) {
            console.error('카메라 오류:', error);
            this.showError('카메라를 사용할 수 없습니다. 갤러리를 이용해주세요.');
            // Fallback으로 파일 입력 사용
            this.fileInput.click();
        }
    }

    async openGallery() {
        try {
            // 토스 인앱에서 갤러리 API 사용
            if (this.webFramework && this.webFramework.fetchAlbumPhotos) {
                const result = await this.webFramework.fetchAlbumPhotos({
                    maxCount: 1
                });
                
                if (result && result.length > 0) {
                    this.displayPreview(result[0]);
                    this.selectedFile = await this.urlToFile(result[0], 'gallery-photo.jpg');
                }
            } else {
                // Fallback: 일반 웹에서 파일 선택
                this.galleryInput.click();
            }
        } catch (error) {
            console.error('갤러리 오류:', error);
            this.showError('갤러리를 사용할 수 없습니다. 파일 선택을 이용해주세요.');
            // Fallback으로 파일 입력 사용
            this.galleryInput.click();
        }
    }

    handleFileSelect(event) {
        const file = event.target.files[0];
        if (file) {
            this.selectedFile = file;
            const reader = new FileReader();
            reader.onload = (e) => {
                this.displayPreview(e.target.result);
            };
            reader.readAsDataURL(file);
        }
    }

    displayPreview(imageUrl) {
        this.previewImage.src = imageUrl;
        this.previewSection.classList.add('show');
        this.resultSection.classList.remove('show');
        this.processingSection.classList.remove('show');
    }

    async processImage() {
        if (!this.selectedFile) {
            this.showError('먼저 이미지를 선택해주세요.');
            return;
        }

        this.showProcessing();

        try {
            const formData = new FormData();
            formData.append('image', this.selectedFile);

            // 백엔드 API 호출 (실제 백엔드 URL로 변경 필요)
            const response = await fetch('/api/process-image', {
                method: 'POST',
                body: formData
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const blob = await response.blob();
            this.processedImageUrl = URL.createObjectURL(blob);
            
            this.hideProcessing();
            this.showResult();
            
        } catch (error) {
            console.error('이미지 처리 오류:', error);
            this.hideProcessing();
            this.showError('이미지 처리 중 오류가 발생했습니다. 다시 시도해주세요.');
        }
    }

    async saveImage() {
        if (!this.processedImageUrl) {
            this.showError('저장할 이미지가 없습니다.');
            return;
        }

        try {
            // 토스 인앱에서 이미지 저장 API 사용
            if (this.webFramework && this.webFramework.saveBase64Data) {
                // 이미지를 base64로 변환하여 저장
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                const img = new Image();
                
                img.onload = async () => {
                    canvas.width = img.width;
                    canvas.height = img.height;
                    ctx.drawImage(img, 0, 0);
                    const base64Data = canvas.toDataURL('image/jpeg', 0.8).split(',')[1];
                    
                    try {
                        await this.webFramework.saveBase64Data({
                            data: base64Data,
                            fileName: `nanobanana-processed-${Date.now()}.jpg`,
                            mimeType: 'image/jpeg'
                        });
                        this.showSuccess('이미지가 갤러리에 저장되었습니다!');
                    } catch (saveError) {
                        console.error('저장 오류:', saveError);
                        this.fallbackDownload();
                    }
                };
                
                img.src = this.processedImageUrl;
            } else {
                // Fallback: 일반 웹에서 다운로드
                this.fallbackDownload();
            }
        } catch (error) {
            console.error('이미지 저장 오류:', error);
            this.showError('이미지 저장 중 오류가 발생했습니다.');
        }
    }

    fallbackDownload() {
        const link = document.createElement('a');
        link.href = this.processedImageUrl;
        link.download = `nanobanana-processed-${Date.now()}.jpg`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        this.showSuccess('이미지 다운로드가 시작되었습니다!');
    }

    showProcessing() {
        this.processingSection.classList.add('show');
        this.previewSection.classList.remove('show');
        this.resultSection.classList.remove('show');
    }

    hideProcessing() {
        this.processingSection.classList.remove('show');
    }

    showResult() {
        this.resultImage.src = this.processedImageUrl;
        this.resultSection.classList.add('show');
    }

    showToast(message, type = 'default') {
        this.toast.textContent = message;
        this.toast.className = 'toast show';
        
        if (type === 'success') {
            this.toast.classList.add('success');
        } else if (type === 'error') {
            this.toast.classList.add('error');
        }
        
        setTimeout(() => {
            this.hideToast();
        }, type === 'error' ? 4000 : 3000);
    }

    hideToast() {
        this.toast.classList.remove('show');
        setTimeout(() => {
            this.toast.className = 'toast';
        }, 300);
    }

    showError(message) {
        this.showToast(message, 'error');
    }

    showSuccess(message) {
        this.showToast(message, 'success');
    }

    async urlToFile(url, filename) {
        try {
            const response = await fetch(url);
            const blob = await response.blob();
            return new File([blob], filename, { type: blob.type });
        } catch (error) {
            console.error('URL을 파일로 변환하는 중 오류:', error);
            return null;
        }
    }
}

// 앱 초기화
document.addEventListener('DOMContentLoaded', () => {
    new ImageProcessor();
});
