function generateBarcode() {
    const barcodeData = document.getElementById('barcodeData').value;
    const canvas = document.getElementById('barcodeCanvas');

    if (!barcodeData) {
        alert('Please enter data to encode');
        return;
    }

    try {
        // Clear previous barcode
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Generate PDF417 barcode using bwip-js
        bwipjs.toCanvas(canvas, {
            bcid: 'pdf417',       // Barcode type
            text: barcodeData,    // Text to encode
            scale: 3,             // Scaling factor
            height: 10,           // Bar height, in millimeters
            includetext: false,   // Don't include text below barcode
            eclevel: 5            // Error correction level (0-8)
        });
    } catch (e) {
        alert('Error generating barcode: ' + e.message);
        console.error(e);
    }
}

// Set default canvas size
document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('barcodeCanvas');
    canvas.width = 400;
    canvas.height = 200;
});

// Pagination variables
let paginatedBarcodes = [];
let currentPage = 1;
const barcodesPerPage = 10; // Show 10 codes per page

function renderBarcodesPage() {
    const container = document.getElementById('bulkBarcodesContainer');
    const pagination = document.getElementById('paginationControls');
    container.innerHTML = '';
    if (paginatedBarcodes.length === 0) {
        pagination.style.display = 'none';
        return;
    }
    pagination.style.display = 'block';
    const startIdx = (currentPage - 1) * barcodesPerPage;
    const endIdx = Math.min(startIdx + barcodesPerPage, paginatedBarcodes.length);
    for (let i = startIdx; i < endIdx; i++) {
        const { runnerId, runnerName, data, filename } = paginatedBarcodes[i];
        // Create barcode card container
        const card = document.createElement('div');
        card.className = 'barcode-card';

        // Canvas for the barcode
        const canvas = document.createElement('canvas');
        canvas.width = 220;
        canvas.height = 110;
        card.appendChild(canvas);
        try {
            bwipjs.toCanvas(canvas, {
                bcid: 'pdf417',
                text: data,
                scale: 2,
                height: 6,
                includetext: false,
                eclevel: 5
            });
        } catch (e) {
            const errorMsg = document.createElement('div');
            errorMsg.textContent = 'Error generating barcode: ' + e.message;
            card.appendChild(errorMsg);
        }
        // Container for text below barcode
        const textContainer = document.createElement('div');
        textContainer.className = 'barcode-text-container';

        const nameSpan = document.createElement('span');
        nameSpan.className = 'runner-name';
        nameSpan.textContent = runnerName;

        const idSpan = document.createElement('span');
        idSpan.className = 'runner-id';
        idSpan.textContent = runnerId;

        textContainer.appendChild(nameSpan);
        textContainer.appendChild(idSpan);
        card.appendChild(textContainer);

        // Save button
        const saveBtn = document.createElement('button');
        saveBtn.textContent = 'Save Image';
        saveBtn.onclick = function() {
            // Create a temporary canvas to merge barcode and text
            const tempCanvas = document.createElement('canvas');
            const tempCtx = tempCanvas.getContext('2d');
            const textHeight = 20; // Approximate height for the text area
            tempCanvas.width = canvas.width;
            tempCanvas.height = canvas.height + textHeight;

            // Draw the barcode onto the temporary canvas
            tempCtx.drawImage(canvas, 0, 0);

            // Style and draw the text
            tempCtx.fillStyle = 'black';
            tempCtx.font = 'bold 10pt "Courier New"';
            tempCtx.textAlign = 'left';
            tempCtx.fillText(runnerName, 5, canvas.height + 15);

            tempCtx.textAlign = 'right';
            tempCtx.fillText(runnerId, tempCanvas.width - 5, canvas.height + 15);

            const link = document.createElement('a');
            link.href = tempCanvas.toDataURL('image/png');
            link.download = (filename ? filename : 'barcode') + '.png';
            link.click();
        };
        card.appendChild(saveBtn);
        container.appendChild(card);
    }
    // Update page info
    document.getElementById('pageInfo').textContent = `Page ${currentPage} of ${Math.ceil(paginatedBarcodes.length / barcodesPerPage)}`;
    document.getElementById('prevPageBtn').disabled = currentPage === 1;
    document.getElementById('nextPageBtn').disabled = currentPage === Math.ceil(paginatedBarcodes.length / barcodesPerPage);
}

function changePage(delta) {
    const totalPages = Math.ceil(paginatedBarcodes.length / barcodesPerPage);
    currentPage += delta;
    if (currentPage < 1) currentPage = 1;
    if (currentPage > totalPages) currentPage = totalPages;
    renderBarcodesPage();
}

// Handle CSV upload and bulk barcode generation
function handleCSVUpload() {
    const fileInput = document.getElementById('csvFile');
    const container = document.getElementById('bulkBarcodesContainer');
    container.innerHTML = '';
    paginatedBarcodes = [];
    currentPage = 1;
    if (!fileInput.files.length) {
        alert('Please select a CSV file.');
        return;
    }
    const file = fileInput.files[0];
    const reader = new FileReader();
    reader.onload = function(e) {
        const csv = e.target.result;
        // Parse CSV using PapaParse
        Papa.parse(csv, {
            header: false,
            skipEmptyLines: true,
            complete: function(results) {
                paginatedBarcodes = results.data.slice(1).map((row, idx) => {
                    if (row.length > 1 && row[0] && row[1]) {
                        return {
                            runnerId: row[0],
                            runnerName: row[1],
                            data: row[0], // Using runner ID for barcode data
                            filename: `${row[0]}_${row[1]}`.replace(/\s+/g, '_') // Create a valid filename
                        };
                    }
                    return null;
                }).filter(Boolean);
                renderBarcodesPage();
                document.getElementById('downloadAllBtn').style.display = 'inline-block'; // Show the button
                document.getElementById('downloadAllBtn').onclick = downloadAll;
            }
        });
    };
    reader.readAsText(file);
}

async function downloadAll() {
    const zip = new JSZip();
    const downloadBtn = document.getElementById('downloadAllBtn');
    downloadBtn.textContent = 'Zipping...';
    downloadBtn.disabled = true;

    for (const barcode of paginatedBarcodes) {
        const { runnerId, runnerName, data, filename } = barcode;
        const canvas = document.createElement('canvas');
        canvas.width = 220;
        canvas.height = 110;

        try {
            await bwipjs.toCanvas(canvas, {
                bcid: 'pdf417',
                text: data,
                scale: 2,
                height: 6,
                includetext: false,
                eclevel: 5
            });

            const tempCanvas = document.createElement('canvas');
            const tempCtx = tempCanvas.getContext('2d');
            const textHeight = 20;
            tempCanvas.width = canvas.width;
            tempCanvas.height = canvas.height + textHeight;

            tempCtx.drawImage(canvas, 0, 0);

            tempCtx.fillStyle = 'black';
            tempCtx.font = 'bold 10pt "Courier New"';
            tempCtx.textAlign = 'left';
            tempCtx.fillText(runnerName, 5, canvas.height + 15);

            tempCtx.textAlign = 'right';
            tempCtx.fillText(runnerId, tempCanvas.width - 5, canvas.height + 15);

            const imageData = tempCanvas.toDataURL('image/png').split(';base64,')[1];
            zip.file(`${filename}.png`, imageData, { base64: true });
        } catch (e) {
            console.error('Error generating barcode for zip:', e);
        }
    }

    zip.generateAsync({ type: 'blob' }).then(content => {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(content);
        link.download = 'barcodes.zip';
        link.click();
        downloadBtn.textContent = 'Download All';
        downloadBtn.disabled = false;
    });
}