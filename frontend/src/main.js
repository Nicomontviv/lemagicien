import { createApp } from 'vue'
import App from './App.vue'
import router from './router'

const app = createApp(App)

// Le decimos a la app que use el sistema de rutas
app.use(router)

app.mount('#app')

// Registrar el Service Worker para la PWA
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .then((registration) => {
        console.log('🎩 Le Magicien PWA: Service Worker registrado con éxito:', registration.scope);
      })
      .catch((error) => {
        console.error('❌ Error al registrar el Service Worker:', error);
      });
  });
}