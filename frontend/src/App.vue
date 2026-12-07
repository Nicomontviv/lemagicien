<script setup>
import { RouterLink, RouterView, useRouter, useRoute } from 'vue-router'

const router = useRouter()
const route = useRoute()

const cerrarSesion = () => {
  // 1. Borramos el ID del usuario del almacenamiento local
  localStorage.removeItem('user_id')
  
  // 2. Redirigimos al login (el guardia del router validará esto y lo dejará pasar)
  router.push('/login')
}
</script>

<template>
  <header class="navbar">
    <RouterLink to="/" class="logo">🎩 Le Magicien</RouterLink>
    
    <nav v-if="route.name !== 'login' && route.name !== 'registro'" class="nav-principal">
      <RouterLink to="/eventos">Eventos</RouterLink>
      <RouterLink to="/shows">Shows</RouterLink>
      <RouterLink to="/trucos">Trucos</RouterLink>
      <button @click="cerrarSesion" class="btn-logout">Salir</button>
    </nav>
  </header>

  <main class="contenedor-principal">
    <RouterView />
  </main>
</template>

<style>
/* Estilos globales básicos */
*, *::before, *::after { box-sizing: border-box; }

html { -webkit-text-size-adjust: 100%; }

body {
  margin: 0;
  /* Aplicamos Roboto a todo el proyecto */
  font-family: 'Roboto', sans-serif;
  background-color: #f4f4f9;
  color: #333;
}

.navbar {
  background-color: #2c3e50;
  padding: 1rem 2rem;
  display: flex;
  justify-content: space-between; /* Esto empuja el logo a la izq y el nav a la der */
  align-items: center;
  flex-wrap: wrap;
  gap: 0.75rem;
  position: sticky;
  top: 0;
  z-index: 500;
}

.nav-principal {
  display: flex;
  align-items: center;
  gap: 1.25rem;
}

.navbar .logo {
  color: white;
  font-size: 1.5rem;
  font-weight: bold;
  text-decoration: none; /* Asegura que el logo no tenga subrayado de link */
}

nav a {
  color: #42b983;
  text-decoration: none;
  font-weight: bold;
  padding: 0.25rem 0;
}

nav a.router-link-exact-active {
  color: white;
}

/* Estilos para el botón de cerrar sesión */
.btn-logout {
  background-color: transparent;
  color: #ff4757;
  border: 1px solid #ff4757;
  padding: 6px 12px;
  border-radius: 6px;
  font-family: 'Roboto', sans-serif;
  font-weight: bold;
  cursor: pointer;
  transition: all 0.3s ease;
}

.btn-logout:hover {
  background-color: #ff4757;
  color: white;
}

.contenedor-principal {
  padding: 2rem;
  max-width: 1000px;
  margin: 0 auto;
}

/* Evita el zoom automático de iOS al tocar un campo (necesita 16px o más) */
input, select, textarea { font-size: 16px; max-width: 100%; }

img { max-width: 100%; height: auto; }

/* ==================== RESPONSIVE ==================== */
@media (max-width: 768px) {
  .navbar { padding: 0.75rem 1rem; }
  .navbar .logo { font-size: 1.25rem; }
  .contenedor-principal { padding: 1.25rem 1rem; }
}

@media (max-width: 480px) {
  /* El menú pasa a un segundo renglón ocupando todo el ancho */
  .nav-principal { width: 100%; justify-content: space-between; gap: 0.5rem; }
  .btn-logout { padding: 5px 10px; }
  .contenedor-principal { padding: 1rem 0.75rem; }
}
</style>