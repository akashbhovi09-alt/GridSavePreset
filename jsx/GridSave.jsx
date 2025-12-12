// =========================================================
// Host Script - Logic for After Effects
// Integrated with features from "FilePicker.jsx"
// =========================================================

if (typeof $._DTCGrid === "undefined") {
    $._DTCGrid = {};
}

// State
$._DTCGrid.currentPath = "";

// ---------------------------------------------------------
// Persistence (Using app.settings as requested)
// ---------------------------------------------------------
$._DTCGrid.getStoredBasePath = function() {
    var prefSection = "DTC_Grid_Extension";
    var prefKey = "basePath";
    
    if (app.settings.haveSetting(prefSection, prefKey)) {
        $._DTCGrid.currentPath = app.settings.getSetting(prefSection, prefKey);
        
        // Validate it still exists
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

// ---------------------------------------------------------
// Folder Picking
// ---------------------------------------------------------
$._DTCGrid.pickFolder = function() {
    try {
        var baseFolder = Folder.selectDialog("Select Preset Root Folder");
        if (baseFolder === null) return "ERROR:CANCELED";

        // Create/Select the specific subfolder "DTC_Grids"
        var gridsFolder = new Folder(baseFolder.fsName + "/DTC_Grids");
        if (!gridsFolder.exists) {
            gridsFolder.create();
        }

        // Store this specific path (ROOT/DTC_Grids)
        $._DTCGrid.savePathSetting(gridsFolder.fsName);
        
        return gridsFolder.fsName;
    } catch(e) {
        return "ERROR:" + e.toString();
    }
};

// ---------------------------------------------------------
// Grid Snapshot Logic
// ---------------------------------------------------------
$._DTCGrid.saveSnapshot = function() {
    try {
        // 1. Validate Path
        if ($._DTCGrid.currentPath === "") {
            // Try to load from settings if memory is empty
            $._DTCGrid.getStoredBasePath(); 
        }

        if ($._DTCGrid.currentPath === "") {
            return JSON.stringify({ status: "error", message: "No folder path set." });
        }

        var destFolder = new Folder($._DTCGrid.currentPath);
        if (!destFolder.exists) {
            return JSON.stringify({ status: "error", message: "Destination folder no longer exists." });
        }

        app.beginUndoGroup("Save Grid Snapshot");

        var gridCompName = "Grid";
        var proj = app.project;

        // 2. Check project
        if (!proj) {
            return JSON.stringify({ status: "error", message: "No project open." });
        }

        // 3. Find the "Grid" comp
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
            return JSON.stringify({ status: "error", message: "Comp named 'Grid' not found in project." });
        }

        // 4. Determine next incremental number
        var files = destFolder.getFiles();
        var maxId = 0;
        
        for (var f = 0; f < files.length; f++) {
            var fileName = files[f].name;
            var match = fileName.match(/^(\d+)\.(png|jpg|jpeg)$/i);
            if (match) {
                var id = parseInt(match[1]);
                if (id > maxId) maxId = id;
            }
        }

        var newId = maxId + 1;
        var newFileName = newId + ".png";
        var file = new File(destFolder.fsName + "/" + newFileName);

        // 5. Save Frame
        var originalRes = gridComp.resolutionFactor.slice();
        gridComp.resolutionFactor = [1, 1]; // Full Res

        try {
            gridComp.saveFrameToPng(0, file); // Time 0
        } catch (e) {
            gridComp.resolutionFactor = originalRes;
            app.endUndoGroup();
            return JSON.stringify({ status: "error", message: "Failed to save frame: " + e.toString() });
        }

        gridComp.resolutionFactor = originalRes;
        app.endUndoGroup();

        // 6. Return Success
        return JSON.stringify({
            status: "success",
            id: newId,
            fileName: newFileName,
            fullPath: file.fsName
        });

    } catch(err) {
        return JSON.stringify({ status: "error", message: "Unexpected Error: " + err.toString() });
    }
};