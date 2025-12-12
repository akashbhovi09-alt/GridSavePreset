// =========================================================
// Host Script - Logic for After Effects
// =========================================================

if (typeof $._DTCGrid === "undefined") {
    $._DTCGrid = {};
}

$._DTCGrid.currentPath = "";

// --- UTILS: JSON & File Handling (From your working code) ---

$._DTCGrid.writeTextFile = function(filePath, content) {
    try {
        var file = new File(filePath);
        var parentFolder = file.parent;
        if (!parentFolder.exists) parentFolder.create();
        
        file.open("w");
        file.encoding = "UTF-8";
        file.write(content);
        file.close();
        return true;
    } catch (e) {
        return false;
    }
};

$._DTCGrid.readTextFile = function(filePath) {
    var file = new File(filePath);
    if (!file.exists) return null;
    
    try {
        file.open("r");
        file.encoding = "UTF-8";
        var content = file.read();
        file.close();
        return content;
    } catch (e) {
        return null;
    }
};

// --- SETTINGS (Persistence) ---

$._DTCGrid.getStoredBasePath = function() {
    var prefSection = "DTC_Grid_Extension";
    var prefKey = "basePath";
    
    if (app.settings.haveSetting(prefSection, prefKey)) {
        $._DTCGrid.currentPath = app.settings.getSetting(prefSection, prefKey);
        var f = new Folder($._DTCGrid.currentPath);
        if (f.exists) {
            return $._DTCGrid.currentPath;
        }
    }
    return "";
};

$._DTCGrid.savePathSetting = function(path) {
    app.settings.saveSetting("DTC_Grid_Extension", "basePath", path);
    $._DTCGrid.currentPath = path;
};

// --- ACTIONS ---

$._DTCGrid.pickFolder = function() {
    try {
        var baseFolder = Folder.selectDialog("Select Preset Root Folder");
        if (baseFolder === null) return "ERROR:CANCELED";

        var gridsFolder = new Folder(baseFolder.fsName + "/DTC_Grids");
        if (!gridsFolder.exists) {
            gridsFolder.create();
        }

        $._DTCGrid.savePathSetting(gridsFolder.fsName);
        return gridsFolder.fsName;
    } catch(e) {
        return "ERROR:" + e.toString();
    }
};

$._DTCGrid.getGridIndex = function() {
    if ($._DTCGrid.currentPath === "") $._DTCGrid.getStoredBasePath();
    if ($._DTCGrid.currentPath === "") return "[]";

    // Read the JSON index
    var jsonPath = $._DTCGrid.currentPath + "/grid_index.json";
    var content = $._DTCGrid.readTextFile(jsonPath);
    
    if (content) return content;
    
    // Fallback: If JSON missing, return empty array (or we could scan folder)
    return "[]"; 
};

$._DTCGrid.saveSnapshot = function() {
    try {
        // 1. Validate Path
        if ($._DTCGrid.currentPath === "") $._DTCGrid.getStoredBasePath();
        if ($._DTCGrid.currentPath === "") return JSON.stringify({ status: "error", message: "No folder path set." });

        var destFolder = new Folder($._DTCGrid.currentPath);
        if (!destFolder.exists) return JSON.stringify({ status: "error", message: "Folder not found." });

        app.beginUndoGroup("Save Grid Snapshot");

        // 2. Find "Grid" Comp
        var gridCompName = "Grid";
        var proj = app.project;
        if (!proj) return JSON.stringify({ status: "error", message: "No project open." });

        var gridComp = null;
        for (var i = 1; i <= proj.numItems; i++) {
            var item = proj.item(i);
            if (item instanceof CompItem && item.name === gridCompName) {
                gridComp = item;
                break;
            }
        }

        if (!gridComp) {
            app.endUndoGroup();
            return JSON.stringify({ status: "error", message: "Comp 'Grid' not found." });
        }

        // 3. Determine ID (Read JSON Index first)
        var jsonPath = destFolder.fsName + "/grid_index.json";
        var indexContent = $._DTCGrid.readTextFile(jsonPath);
        var gridIndex = [];
        if (indexContent) {
            try { gridIndex = JSON.parse(indexContent); } catch(e){}
        }

        // Find max ID from JSON
        var maxId = 0;
        for (var j=0; j<gridIndex.length; j++) {
            if (gridIndex[j].id > maxId) maxId = gridIndex[j].id;
        }
        
        // Also check files (safety net)
        var files = destFolder.getFiles();
        for (var f = 0; f < files.length; f++) {
            var match = files[f].name.match(/^(\d+)\.(png|jpg)$/i);
            if (match) {
                var fid = parseInt(match[1]);
                if (fid > maxId) maxId = fid;
            }
        }

        var newId = maxId + 1;
        var fileName = newId + ".png";
        var file = new File(destFolder.fsName + "/" + fileName);

        // 4. Save Image
        var originalRes = gridComp.resolutionFactor.slice();
        gridComp.resolutionFactor = [1, 1];

        try {
            gridComp.saveFrameToPng(0, file);
        } catch (e) {
            gridComp.resolutionFactor = originalRes;
            app.endUndoGroup();
            return JSON.stringify({ status: "error", message: "Save failed: " + e.toString() });
        }

        gridComp.resolutionFactor = originalRes;
        
        // 5. Update JSON Index
        gridIndex.push({ id: newId, fileName: fileName });
        $._DTCGrid.writeTextFile(jsonPath, JSON.stringify(gridIndex));

        app.endUndoGroup();

        return JSON.stringify({
            status: "success",
            id: newId,
            fileName: fileName,
            // Return folder path so JS can construct URL
            folderPath: destFolder.fsName 
        });

    } catch(err) {
        return JSON.stringify({ status: "error", message: "Unexpected Error: " + err.toString() });
    }
};