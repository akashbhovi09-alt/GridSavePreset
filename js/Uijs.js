/* global csInterface, fs, path */

// =========================================================
// 1. Utilities & Globals
// =========================================================

// Global State
let currentFolderPath = ""; 
let currentSelection = null;

// Promise wrapper for CSInterface.evalScript
function evalScript(script) {
    return new Promise((resolve, reject) => {
        // ALWAYS access via window.csInterface to ensure we get the instance from main.js
        var csi = window.csInterface;
        
        if (!csi) {
            console.error("CSInterface is undefined. Check if CSInterface.js is included in index.html");
            reject("CSInterface not initialized");
            return;
        }

        csi.evalScript(script, (res) => {
            if (res === "undefined" || res === "null") resolve(null);
            else if (res && res.toString().startsWith("ERROR:")) reject(res);
            else resolve(res);
        });
    });
}

// =========================================================
// 2. Initialization
// =========================================================

window.onload = async () => {
    console.log("UI loaded.");

    // Restore the stored base path from After Effects settings (Persistence)
    try {
        const storedPath = await evalScript("$._DTCGrid.getStoredBasePath()");
        if (storedPath && storedPath !== "" && storedPath !== "MOCK_SUCCESS") {
            currentFolderPath = storedPath;
            updatePathDisplay(currentFolderPath);
            refreshGridButtons();
        }
    } catch (e) {
        console.log("No stored path found or error:", e);
    }

    // Attach Event Listeners
    var btnPick = document.getElementById('btn-pick-folder');
    var btnSave = document.getElementById('btn-save-grid');

    if(btnPick) btnPick.addEventListener('click', handlePickFolder);
    else console.error("Button btn-pick-folder not found in HTML");

    if(btnSave) btnSave.addEventListener('click', handleSaveGrid);
    else console.error("Button btn-save-grid not found in HTML");
};

// =========================================================
// 3. Core Functions
// =========================================================

async function handlePickFolder() {
    try {
        // Calls the JSX function which opens the Native OS Dialog
        const newPath = await evalScript("$._DTCGrid.pickFolder()");
        
        if (newPath && newPath !== "ERROR:CANCELED") {
            currentFolderPath = newPath;
            updatePathDisplay(currentFolderPath);
            refreshGridButtons();
        }
    } catch (e) {
        alert("Error picking folder: " + e);
    }
}

async function handleSaveGrid() {
    if (!currentFolderPath) {
        alert("Please pick a Preset Folder first.");
        return;
    }

    // Trigger the save in JSX
    try {
        const resultJSON = await evalScript("$._DTCGrid.saveSnapshot()");
        
        // Check for mock response
        if (resultJSON === "MOCK_SUCCESS") return;

        // Parse the result
        const res = JSON.parse(resultJSON);

        if (res.status === "success") {
            refreshGridButtons();
            selectGrid(res.id, res.fullPath);
        } else {
            alert(res.message);
        }
    } catch (e) {
        console.error(e);
        alert("Failed to save grid. See console for details.");
    }
}

// =========================================================
// 4. UI Updates & File System (Node.js)
// =========================================================

function updatePathDisplay(pathStr) {
    const displayEl = document.getElementById('folder-path-display');
    if (displayEl) {
        displayEl.innerText = pathStr || "No folder selected";
        displayEl.title = pathStr;
    }
}

function refreshGridButtons() {
    if (!currentFolderPath) return;

    // Use window.fs and window.path to ensure access
    const fs = window.fs;
    const path = window.path;
    
    // The folder path stored in JSX already points to ".../DTC_Grids"
    // So we read it directly.
    const dtcPath = currentFolderPath;
    const container = document.getElementById('grid-buttons-container');
    if (!container) return;
    
    container.innerHTML = ""; // Clear existing

    if (!fs || !fs.existsSync(dtcPath)) {
        return; 
    }

    try {
        const files = fs.readdirSync(dtcPath);
        
        let gridFiles = [];
        
        files.forEach((file) => {
            // Match "1.png", "2.jpg"
            const match = file.match(/^(\d+)\.(png|jpg|jpeg)$/i);
            if (match) {
                gridFiles.push({
                    id: parseInt(match[1]),
                    fileName: file,
                    fullPath: path.join(dtcPath, file)
                });
            }
        });

        // Sort Ascending
        gridFiles.sort((a, b) => a.id - b.id);

        // Create Buttons
        gridFiles.forEach((grid) => {
            const btn = document.createElement('button');
            btn.className = 'grid-btn';
            btn.innerText = grid.id;
            btn.onclick = () => selectGrid(grid.id, grid.fullPath);
            container.appendChild(btn);
        });

    } catch (e) {
        console.error("Error reading directory:", e);
    }
}

function selectGrid(id, imagePath) {
    currentSelection = id;
    
    const img = document.getElementById('grid-preview-img');
    const placeholder = document.getElementById('placeholder-text');
    
    if (img && placeholder) {
        // Normalize path for URL (replace backslashes with forward slashes)
        let cleanPath = imagePath.replace(/\\/g, '/');
        // Ensure it starts with / if on Mac/Linux or looks like a protocol path
        if (!cleanPath.startsWith('/') && !cleanPath.includes(':')) {
            cleanPath = '/' + cleanPath;
        }

        // Add timestamp to prevent caching
        img.src = "file://" + cleanPath + "?" + new Date().getTime(); 
        img.style.display = 'block';
        placeholder.style.display = 'none';

        img.onerror = () => {
            img.style.display = 'none';
            placeholder.innerText = "Error loading image";
            placeholder.style.display = 'block';
        };
    }

    // Update Button Active State
    const btns = document.querySelectorAll('.grid-btn');
    btns.forEach((b) => {
        b.classList.remove('active');
        if (parseInt(b.innerText) === id) {
            b.classList.add('active');
        }
    });
}