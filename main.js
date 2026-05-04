const { app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage } = require('electron');
const path = require('path');
const Store = require('electron-store').default;

const store = new Store();

let mainWindow;
let tray;
let isFloating = true; // Modo flotante (always on top) por defecto

// ─────────────────────────────────────────────
// CREAR VENTANA PRINCIPAL
// ─────────────────────────────────────────────
function createWindow() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;

  mainWindow = new BrowserWindow({
    width: 380,
    height: 600,
    minWidth: 320,
    minHeight: 400,
    maxWidth: 500,
    maxHeight: 800,
    // Posición: esquina inferior derecha
    x: width - 400,
    y: height - 630,
    frame: false,           // Sin barra de título nativa (usamos la nuestra)
    transparent: false,
    resizable: true,
    alwaysOnTop: true,
    skipTaskbar: false,
    show: false,            // No mostrar hasta que esté listo
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile('index.html');

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  ipcMain.on('minimize-window', () => {
  mainWindow.minimize();
});

  // Si el usuario cierra la ventana, la ocultamos (no la cerramos del todo)
  mainWindow.on('close', (event) => {
    event.preventDefault();
    mainWindow.hide();
  });
}

// ─────────────────────────────────────────────
// CREAR TRAY (icono en la bandeja del sistema)
// ─────────────────────────────────────────────
function createTray() {
  // Icono simple en base64 (puedes reemplazar por tu logo)
  const icon = nativeImage.createFromDataURL(
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAAXNSR0IArs4c6QAAAERlWElmTU0AKgAAAAgAAYdpAAQAAAABAAAAGgAAAAAAA6ABAAMAAAABAAEAAKACAAQAAAABAAAAIKADAAQAAAABAAAAIAAAAACshmLzAAABmklEQVRYCe2WvU4DMRCEcwhICChFCqFASQE8AC9AS0PLK/AKdHTQIiGEKEACJCQIoaChQEIgpIj8SOf1ZW3n7uxDFF/pJO/u7Oy3e75LKTU1NTU1NTU1NTVXDjCz3e12e9/3/aOUslLK8ziObxFxExH3zOw5hPA4HMdxWghhjoi3iPhARK4RkVLKdSmlIyK+iIicc64hxGNETEScAuAVAK8B4AqAEwBWAJgD4BEANgFgFwAGAeARQFYJAOh7AHQBoA8ALQCoAdABgBYA9ACgBQA9AGgBQA8AWgDQA4AWAPQAANQL3gNAC6AHAC0A6AFACwB6ANAC4D8A9ACgBQA9AGgBQA8AWgDQA4AWAPQAANQL3gNAC6AHAC0A6AFACwB6ANAC4D8A9ACgBQA9AGgBQA8AWgDQA4AWAPQAANQL3gNAC6AHAC0A6AFACwB6ANAC4D8A9ACgBQA9AGgBQA8AWgDQA4AWAPQAANQL3gNAC6AHAC0A6AFACwB6ANAC4D8AfgFkJyRtfAAAAABJRU5ErkJggg=='
  );

  tray = new Tray(icon);
  tray.setToolTip('Snipe - Asistente Financiero');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Abrir Snipe',
      click: () => {
        mainWindow.show();
        mainWindow.focus();
      },
    },
    { type: 'separator' },
    {
      label: 'Modo flotante',
      type: 'checkbox',
      checked: isFloating,
      click: (item) => {
        isFloating = item.checked;
        mainWindow.setAlwaysOnTop(isFloating);
        mainWindow.webContents.send('floating-changed', isFloating);
      },
    },
    { type: 'separator' },
    {
      label: 'Salir',
      click: () => {
        app.exit(0);
      },
    },
  ]);

  tray.setContextMenu(contextMenu);

  // Click en el icono de tray: mostrar/ocultar ventana
  tray.on('click', () => {
    if (mainWindow.isVisible()) {
      mainWindow.hide();
    } else {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

// ─────────────────────────────────────────────
// IPC - Comunicación con el renderer
// ─────────────────────────────────────────────

// Minimizar a tray
ipcMain.on('minimize-to-tray', () => {
  mainWindow.hide();
});

// Cerrar app completamente
ipcMain.on('quit-app', () => {
  app.exit(0);
});

// Toggle modo flotante
ipcMain.on('toggle-floating', (event, value) => {
  isFloating = value;
  mainWindow.setAlwaysOnTop(isFloating);
  // Actualizar el menú del tray
  createTray();
});

// Arrastrar ventana
ipcMain.on('start-drag', () => {
  // Manejado en el renderer con -webkit-app-region
});

// Leer token guardado
ipcMain.handle('get-token', () => {
  return store.get('license_token', null);
});

// Guardar token
ipcMain.handle('save-token', (event, token) => {
  store.set('license_token', token);
  return true;
});

// Borrar token (cerrar sesión)
ipcMain.handle('clear-token', () => {
  store.delete('license_token');
  return true;
});

// ─────────────────────────────────────────────
// APP LIFECYCLE
// ─────────────────────────────────────────────
app.whenReady().then(() => {
  createWindow();
  createTray();
});

// En macOS, no cerrar la app al cerrar todas las ventanas
app.on('window-all-closed', (e) => {
  e.preventDefault();
});
