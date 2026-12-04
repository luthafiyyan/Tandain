/**
 * toast.js
 * Komponen notifikasi mengambang (floating pill) yang aksesibel.
 */

export function showToast(message, duration = 2600) {
  const container = document.getElementById('toastContainer');
  if (!container || !message) return;

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;

  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.2s ease';
    setTimeout(() => {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 200);
  }, duration);
}
