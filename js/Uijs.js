/* global csInterface */

// =========================================================
// 1. Utilities & Globals
// =========================================================

let currentFolderPath = ""; 
let currentSelection = null;

// Helper: Promise wrapper for evalScript (Matches your working code)
function evalScript(script) {
    return new Promise((resolve, reject) => {
        var csi = window.csInterface;
        if (!csi) {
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

// Helper: Construct File URL (EXACT LOGIC FROM YOUR WORKING CODE)
function getFileUrl(folderPath, fileName) {
    if (!folderPath || !fileName) return "";
    
    // 1. Normalize slashes
    const root = folderPath.replace(/\\/g, '/');
    
    // 2. Ensure root starts with / (Crucial for Windows file:///)
    const cleanRoot = root.startsWith('/') ? root : '/' + root;
    
    // 3. Construct full path
    // Using simple concatenation like your working example
    return `file://${cleanRoot}/${fileName}`;
}

// =========================================================
// 2. Initialization
// =========================================================

window.onload = async () => {
    // Restore the stored base path
    try {
        const storedPath = await evalScript("$._DTCGrid.getStoredBasePath()");
        if (storedPath && storedPath !== "" && storedPath !== "MOCK_SUCCESS") {
            currentFolderPath = storedPath;
            updatePathDisplay(currentFolderPath);
            refreshGridButtons();
        }
    } catch (e) {
        console.log("No stored path found");
    }

    // Attach Listeners
    var btnPick = document.getElementById('btn-pick-folder');
    var btnSave = document.getElementById('btn-save-grid');

    if(btnPick) btnPick.addEventListener('click', handlePickFolder);
    if(btnSave) btnSave.addEventListener('click', handleSaveGrid);
};

// =========================================================
// 3. Core Functions
// =========================================================

async function handlePickFolder() {
    try {
        const newPath = await evalScript("$._DTCGrid.pickFolder()");
        if (newPath && newPath !== "ERROR:CANCELED") {
            currentFolderPath = newPath;
            updatePathDisplay(currentFolderPath);
            refreshGridButtons();
        }
    } catch (e) {
        alert("Error: " + e);
    }
}

async function handleSaveGrid() {
    if (!currentFolderPath) {
        alert("Please pick a Preset Folder first.");
        return;
    }

    try {
        const resultJSON = await evalScript("$._DTCGrid.saveSnapshot()");
        if (!resultJSON || resultJSON === "MOCK_SUCCESS") return;

        const res = JSON.parse(resultJSON);

        if (res.status === "success") {
            // Refresh list from JSON
            refreshGridButtons();
            
            // Select new grid
            selectGrid(res.id, res.fileName);
        } else {
            alert(res.message);
        }
    } catch (e) {
        console.error(e);
        alert("Failed to save grid.");
    }
}

// =========================================================
// 4. UI Updates
// =========================================================

function updatePathDisplay(pathStr) {
    const displayEl = document.getElementById('folder-path-display');
    if (displayEl) {
        displayEl.innerText = pathStr || "No folder selected";
        displayEl.title = pathStr;
    }
}

async function refreshGridButtons() {
    if (!currentFolderPath) return;
    
    const container = document.getElementById('grid-buttons-container');
    if (!container) return;
    container.innerHTML = "Loading...";

    try {
        // Read the JSON index instead of fs.readdir
        const jsonStr = await evalScript("$._DTCGrid.getGridIndex()");
        container.innerHTML = ""; // Clear loading text

        let gridFiles = [];
        try {
            gridFiles = JSON.parse(jsonStr);
        } catch(e) {
            console.log("JSON parse error or empty");
            gridFiles = [];
        }

        // Sort Ascending
        gridFiles.sort((a, b) => a.id - b.id);

        // Create Buttons
        gridFiles.forEach((grid) => {
            const btn = document.createElement('button');
            btn.className = 'grid-btn';
            btn.innerText = grid.id;
            // Pass fileName (e.g., "1.png") to selectGrid
            btn.onclick = () => selectGrid(grid.id, grid.fileName);
            container.appendChild(btn);
        });

    } catch (e) {
        console.error("Error refreshing grids:", e);
        container.innerHTML = "Error loading grids";
    }
}

function selectGrid(id, fileName) {
    currentSelection = id;
    
    const img = document.getElementById('grid-preview-img');
    const placeholder = document.getElementById('placeholder-text');
    
    if (img && placeholder) {
        // Construct URL using the working code's logic
        const fullUrl = getFileUrl(currentFolderPath, fileName);
        
        // Add timestamp to force refresh
        img.src = fullUrl + "?t=" + new Date().getTime(); 
        
        img.style.display = 'block';
        placeholder.style.display = 'none';

        img.onerror = () => {
            console.error("Failed to load image at:", fullUrl);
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