let scannerVideo = null;
let scannerCanvas = null;
let scannerCtx = null;
let scannerRunning = false;
let scannerCallback = null;
let scannerStream = null;
let scanFrameId = null;

function startQRScanner(onScan) {
    scannerCallback = onScan;
    scannerRunning = true;

    scannerVideo = document.getElementById('scanner-video');
    scannerCanvas = document.createElement('canvas');
    scannerCtx = scannerCanvas.getContext('2d', { willReadFrequently: true });

    navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 640 } },
        audio: false,
    }).then(stream => {
        scannerStream = stream;
        scannerVideo.srcObject = stream;
        scannerVideo.play();
        requestAnimationFrame(scanLoop);
    }).catch(err => {
        console.error('Ошибка камеры:', err);
        alert('Не удалось получить доступ к камере.');
        stopQRScanner();
    });
}

function stopQRScanner() {
    scannerRunning = false;
    if (scanFrameId) cancelAnimationFrame(scanFrameId);
    if (scannerStream) {
        scannerStream.getTracks().forEach(t => t.stop());
        scannerStream = null;
    }
    if (scannerVideo) scannerVideo.srcObject = null;
    document.getElementById('scanner-overlay').classList.remove('active');
}

function scanLoop() {
    if (!scannerRunning) return;

    if (scannerVideo.readyState === scannerVideo.HAVE_ENOUGH_DATA) {
        const vw = scannerVideo.videoWidth;
        const vh = scannerVideo.videoHeight;
        if (vw === 0 || vh === 0) {
            scanFrameId = requestAnimationFrame(scanLoop);
            return;
        }
        scannerCanvas.width = vw;
        scannerCanvas.height = vh;
        scannerCtx.drawImage(scannerVideo, 0, 0, vw, vh);
        const imageData = scannerCtx.getImageData(0, 0, vw, vh);

        try {
            const code = jsQR(imageData.data, vw, vh, { inversionAttempts: 'dontInvert' });
            if (code && code.data) {
                try {
                    const data = JSON.parse(code.data);
                    if (isValidHeroData(data)) {
                        scannerCallback(data);
                        return;
                    }
                } catch (e) {}
            }
        } catch (e) {}
    }
    scanFrameId = requestAnimationFrame(scanLoop);
}

function isValidHeroData(data) {
    if (!data) return false;
    
    if (Array.isArray(data) && data.length === 6) {
        data.name = data[0];
        data.archetype = data[1] === 'm' ? 'mage' : data[1] === 'w' ? 'warrior' : data[1] === 'd' ? 'dinosaur' : data[1];
        data.stats = { strength: data[2], agility: data[3], intelligence: data[4] };
        data.correctAnswers = data[5];
        return true;
    }
    
    if (data.n && data.a && data.s !== undefined) {
        data.name = data.n;
        data.archetype = data.a === 'm' ? 'mage' : data.a === 'w' ? 'warrior' : data.a === 'd' ? 'dinosaur' : 'inventor';
        data.stats = { strength: data.s, agility: data.g, intelligence: data.i };
        data.correctAnswers = data.c;
        return true;
    }
    
    return data.name && data.archetype && data.stats && typeof data.correctAnswers === 'number';
}