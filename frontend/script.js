document.addEventListener('DOMContentLoaded', () => {
    // Elements
    const inputs = {
        person: document.getElementById('person-input'),
        outfit: document.getElementById('outfit-input'),
        background: document.getElementById('background-input')
    };

    const cards = {
        person: document.getElementById('card-person'),
        outfit: document.getElementById('card-outfit'),
        background: document.getElementById('card-background')
    };

    const previews = {
        person: document.getElementById('preview-person'),
        outfit: document.getElementById('preview-outfit'),
        background: document.getElementById('preview-background')
    };

    const generateBtn = document.getElementById('generate-btn');
    const statusMsg = document.getElementById('status-msg');
    const resultArea = document.getElementById('result-area');
    const resultImg = document.getElementById('result-img');
    const loader = document.getElementById('loader');
    const downloadBtn = document.getElementById('download-btn');

    // State
    const files = {
        person: null,
        outfit: null,
        background: null
    };

    // Helper: Setup Click Triggers
    // Handle Outfit & Background (Standard Uploads)
    ['outfit', 'background'].forEach(key => {
        cards[key].addEventListener('click', () => {
            inputs[key].click();
        });

        inputs[key].addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                files[key] = file;
                const reader = new FileReader();
                reader.onload = (e) => {
                    previews[key].style.backgroundImage = `url(${e.target.result})`;
                    cards[key].classList.add('has-image');
                    checkReadiness();
                };
                reader.readAsDataURL(file);
            }
        });
    });

    // Handle Person Card (Upload + Camera)
    const btnUploadPerson = document.getElementById('btn-upload-person');
    const btnCameraPerson = document.getElementById('btn-camera-person');
    const cameraContainer = document.getElementById('camera-container');
    const video = document.getElementById('camera-video');
    const btnCapture = document.getElementById('btn-capture');
    const btnCloseCamera = document.getElementById('btn-close-camera');
    const canvas = document.getElementById('camera-canvas');
    let stream = null;

    // Upload Button
    btnUploadPerson.addEventListener('click', (e) => {
        e.stopPropagation(); // Prevent card click if we had one
        inputs.person.click();
    });

    // Native Input Change
    inputs.person.addEventListener('change', (e) => {
        const file = e.target.files[0];
        handlePersonFile(file);
    });

    // Camera Button
    btnCameraPerson.addEventListener('click', async (e) => {
        e.stopPropagation();
        try {
            stream = await navigator.mediaDevices.getUserMedia({ video: true });
            video.srcObject = stream;
            cameraContainer.classList.remove('hidden');
        } catch (err) {
            alert("Could not access camera: " + err.message);
        }
    });

    // Capture Button
    btnCapture.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!stream) return;

        // Draw to canvas
        const context = canvas.getContext('2d');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        context.drawImage(video, 0, 0, canvas.width, canvas.height);

        // Convert to Blob/File
        canvas.toBlob((blob) => {
            const file = new File([blob], "capture.png", { type: "image/png" });
            handlePersonFile(file);
            stopCamera();
        }, 'image/png');
    });

    // Close Camera
    btnCloseCamera.addEventListener('click', (e) => {
        e.stopPropagation();
        stopCamera();
    });

    function stopCamera() {
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
            stream = null;
        }
        cameraContainer.classList.add('hidden');
    }

    function handlePersonFile(file) {
        if (file) {
            files.person = file;
            const reader = new FileReader();
            reader.onload = (e) => {
                previews.person.style.backgroundImage = `url(${e.target.result})`;
                cards.person.classList.add('has-image');
                checkReadiness();
            };
            reader.readAsDataURL(file);
        }
    }

    // Reset Person Card on Click (if needed to re-upload)
    cards.person.addEventListener('click', (e) => {
        // Only if clicking the card background (not buttons) and already has image?
        // Let's keep it simple: Buttons allow changing source.
        // If it has image, clicking doesn't do much unless we add a "Remove" button.
        // For now, user can click "Camera" or "Upload" again to replace.
    });

    // Helper: Check if all files are uploaded
    function checkReadiness() {
        if (files.person && files.outfit && files.background) {
            generateBtn.disabled = false;
        } else {
            generateBtn.disabled = true;
        }
    }

    // Generate Action
    generateBtn.addEventListener('click', async () => {
        if (generateBtn.disabled) return;

        // UI Updates
        generateBtn.disabled = true;
        generateBtn.textContent = 'Generating...';
        statusMsg.classList.remove('hidden');
        resultArea.classList.add('hidden');
        loader.classList.remove('hidden'); // though result area is hidden, pre-show setup

        // Prepare Data
        const formData = new FormData();
        formData.append('person_image', files.person);
        formData.append('outfit_image', files.outfit);
        formData.append('background_image', files.background);

        try {
            // Call API
            // Note: Assuming backend is running on port 8000
            const response = await fetch('http://localhost:8000/generate', {
                method: 'POST',
                body: formData
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.detail || 'Generation failed');
            }

            const data = await response.json();

            // Success
            resultImg.src = `http://localhost:8000${data.image_url}`;
            downloadBtn.href = `http://localhost:8000${data.image_url}`;

            resultImg.onload = () => {
                resultArea.classList.remove('hidden');
                resultArea.scrollIntoView({ behavior: 'smooth' });
            };

        } catch (error) {
            alert(`Error: ${error.message}`);
        } finally {
            // Reset UI
            generateBtn.disabled = false;
            generateBtn.textContent = 'Generate AI Photo';
            statusMsg.classList.add('hidden');
            loader.classList.add('hidden');
        }
    });
});
