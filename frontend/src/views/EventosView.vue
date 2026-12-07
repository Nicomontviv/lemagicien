<script setup>
import { ref, computed, onMounted } from 'vue'

const eventos = ref([])
const error = ref(null)
const cargando = ref(true)

const mostrarFormulario = ref(false)
const guardando = ref(false)
const usuarioId = localStorage.getItem('user_id')

const showsDisponibles = ref([])

const ESTADOS = ['Pendiente', 'Confirmado', 'Realizado', 'Cancelado']
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']

const hoy = new Date()
const anioSeleccionado = ref(hoy.getFullYear())
const mesSeleccionado = ref(null) // null = ver toda la agenda; 1..12 = filtrar por ese mes

const eventoVacio = () => ({
  usuario_id: usuarioId,
  show_id: '',
  cliente: '',
  fecha: '',
  hora: '',
  direccion: '',
  monto: '',
  observaciones: ''
})

const nuevoEvento = ref(eventoVacio())

// --- CARGA DE DATOS ---
const cargarEventos = async () => {
  cargando.value = true
  try {
    const url = usuarioId
      ? `/backend/api/eventos/agenda.php?usuario_id=${usuarioId}`
      : '/backend/api/eventos/agenda.php'
    const respuesta = await fetch(url)
    if (!respuesta.ok) throw new Error('Error al cargar la agenda')
    const data = await respuesta.json()
    // Si no hay eventos, el backend devuelve un objeto (no un array): nos cubrimos
    eventos.value = Array.isArray(data) ? data : []
  } catch (err) {
    error.value = err.message
  } finally {
    cargando.value = false
  }
}

const cargarShowsDisponibles = async () => {
  if (!usuarioId) return
  try {
    const respuesta = await fetch(`/backend/api/shows/buscar.php?usuario_id=${usuarioId}`)
    if (respuesta.ok) showsDisponibles.value = await respuesta.json()
  } catch (err) {
    console.error(err)
  }
}

// --- INGRESOS (se calculan a partir de la agenda) ---
const monto = (e) => Number(e.monto) || 0
const anioDe = (e) => Number(e.fecha.slice(0, 4))
const mesDe = (e) => Number(e.fecha.slice(5, 7))

const realizados = computed(() => eventos.value.filter(e => e.estado === 'Realizado'))

// Lo ganado: solo cuenta lo que está marcado como "Realizado"
const totalHistorico = computed(() => realizados.value.reduce((acc, e) => acc + monto(e), 0))

// Lo que todavía no cobraste: shows Pendientes o Confirmados
const porCobrar = computed(() => eventos.value
  .filter(e => e.estado === 'Pendiente' || e.estado === 'Confirmado')
  .reduce((acc, e) => acc + monto(e), 0))

const cantidadPorCobrar = computed(() => eventos.value
  .filter(e => e.estado === 'Pendiente' || e.estado === 'Confirmado').length)

// Años con eventos (siempre incluye el año actual)
const aniosDisponibles = computed(() => {
  const anios = new Set(eventos.value.map(anioDe))
  anios.add(hoy.getFullYear())
  return [...anios].sort((a, b) => b - a)
})

// Desglose mensual del año seleccionado
const resumenMensual = computed(() => {
  const meses = MESES.map((nombre, i) => ({ numero: i + 1, nombre, total: 0, cantidad: 0, porCobrar: 0 }))
  for (const e of eventos.value) {
    if (anioDe(e) !== anioSeleccionado.value) continue
    const m = meses[mesDe(e) - 1]
    if (e.estado === 'Realizado') {
      m.total += monto(e)
      m.cantidad++
    } else if (e.estado === 'Pendiente' || e.estado === 'Confirmado') {
      m.porCobrar += monto(e)
    }
  }
  return meses
})

const totalAnio = computed(() => resumenMensual.value.reduce((acc, m) => acc + m.total, 0))
const showsAnio = computed(() => resumenMensual.value.reduce((acc, m) => acc + m.cantidad, 0))
const maximoMensual = computed(() => Math.max(...resumenMensual.value.map(m => m.total), 1))
const promedioMensual = computed(() => {
  const mesesConIngresos = resumenMensual.value.filter(m => m.total > 0).length
  return mesesConIngresos ? totalAnio.value / mesesConIngresos : 0
})

const anchoBarra = (total) => `${Math.round((total / maximoMensual.value) * 100)}%`

const seleccionarMes = (numero) => {
  mesSeleccionado.value = mesSeleccionado.value === numero ? null : numero
}

const cambiarAnio = () => { mesSeleccionado.value = null }

// Agenda visible: completa o filtrada por el mes elegido
const eventosVisibles = computed(() => {
  if (!mesSeleccionado.value) return eventos.value
  return eventos.value.filter(e => anioDe(e) === anioSeleccionado.value && mesDe(e) === mesSeleccionado.value)
})

const tituloAgenda = computed(() => mesSeleccionado.value
  ? `Eventos de ${MESES[mesSeleccionado.value - 1]} ${anioSeleccionado.value}`
  : 'Agenda completa')

// --- CREAR EVENTO ---
const guardarEvento = async () => {
  const e = nuevoEvento.value
  if (!e.show_id || !e.cliente || !e.fecha || !e.hora || e.monto === '') {
    alert('Completá show, cliente, fecha, hora y monto.')
    return
  }
  guardando.value = true
  try {
    const respuesta = await fetch('/backend/api/eventos/crear.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(e)
    })
    const data = await respuesta.json()
    if (respuesta.ok) {
      nuevoEvento.value = eventoVacio()
      mostrarFormulario.value = false
      await cargarEventos()
    } else {
      alert('Atención: ' + data.mensaje)
    }
  } catch (err) {
    alert('Falló la conexión.')
  } finally {
    guardando.value = false
  }
}

// --- CAMBIAR ESTADO ---
// Los totales se recalculan solos porque dependen de la lista de eventos
const cambiarEstado = async (evento, nuevoEstado) => {
  if (evento.estado === nuevoEstado) return
  const estadoAnterior = evento.estado
  evento.estado = nuevoEstado // actualización optimista
  try {
    const respuesta = await fetch('/backend/api/eventos/cambiar_estado.php', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: evento.id, estado: nuevoEstado })
    })
    const data = await respuesta.json()
    if (!respuesta.ok) {
      evento.estado = estadoAnterior
      alert('Atención: ' + data.mensaje)
    }
  } catch (err) {
    evento.estado = estadoAnterior
    alert('Error de conexión.')
  }
}

// --- FORMATOS ---
const formatearDinero = (valor) =>
  '$' + Number(valor).toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })

const formatearFecha = (fecha) => {
  const [anio, mes, dia] = fecha.split('-')
  return `${dia}/${mes}/${anio}`
}

const formatearHora = (hora) => hora?.slice(0, 5)

const claseEstado = (estado) => `estado estado-${estado.toLowerCase()}`

onMounted(() => {
  cargarEventos()
  cargarShowsDisponibles()
})
</script>

<template>
  <div class="vista-eventos">
    <div class="header-acciones">
      <h1>📅 Mi Agenda</h1>
      <button class="btn-toggle" @click="mostrarFormulario = !mostrarFormulario">
        {{ mostrarFormulario ? 'Cancelar' : '+ Nuevo Evento' }}
      </button>
    </div>

    <!-- FORMULARIO -->
    <div v-if="mostrarFormulario" class="formulario-crear">
      <h3>Registrar nueva contratación</h3>
      <div class="inputs-grid">
        <select v-model="nuevoEvento.show_id">
          <option value="" disabled>Seleccioná un show</option>
          <option v-for="show in showsDisponibles" :key="show.id" :value="show.id">{{ show.nombre }}</option>
        </select>
        <input v-model="nuevoEvento.cliente" type="text" placeholder="Nombre del cliente" />
      </div>
      <div class="inputs-grid tres">
        <input v-model="nuevoEvento.fecha" type="date" />
        <input v-model="nuevoEvento.hora" type="time" />
        <input v-model="nuevoEvento.monto" type="number" min="0" step="0.01" inputmode="decimal" placeholder="Monto acordado" />
      </div>
      <input v-model="nuevoEvento.direccion" type="text" placeholder="Dirección (opcional)" class="input-full" />
      <textarea v-model="nuevoEvento.observaciones" placeholder="Observaciones (opcional)..."></textarea>
      <p v-if="showsDisponibles.length === 0" class="aviso">
        Todavía no tenés shows creados. Armá uno primero en la sección Shows.
      </p>
      <button class="btn-guardar" @click="guardarEvento" :disabled="guardando || showsDisponibles.length === 0">
        {{ guardando ? 'Guardando...' : 'Registrar Evento' }}
      </button>
    </div>

    <div v-if="cargando">Cargando agenda...</div>
    <div v-else-if="error" class="error-msg">{{ error }}</div>

    <template v-else>
      <!-- RESUMEN DE INGRESOS -->
      <section class="resumen">
        <div class="kpi kpi-total">
          <span class="kpi-label">💰 Ingresos totales</span>
          <strong class="kpi-valor">{{ formatearDinero(totalHistorico) }}</strong>
          <span class="kpi-detalle">{{ realizados.length }} show{{ realizados.length === 1 ? '' : 's' }} realizado{{ realizados.length === 1 ? '' : 's' }}</span>
        </div>
        <div class="kpi">
          <span class="kpi-label">📆 Ganado en {{ anioSeleccionado }}</span>
          <strong class="kpi-valor">{{ formatearDinero(totalAnio) }}</strong>
          <span class="kpi-detalle">Promedio: {{ formatearDinero(Math.round(promedioMensual)) }} / mes</span>
        </div>
        <div class="kpi kpi-pendiente">
          <span class="kpi-label">⏳ Por cobrar</span>
          <strong class="kpi-valor">{{ formatearDinero(porCobrar) }}</strong>
          <span class="kpi-detalle">{{ cantidadPorCobrar }} pendiente{{ cantidadPorCobrar === 1 ? '' : 's' }} o confirmado{{ cantidadPorCobrar === 1 ? '' : 's' }}</span>
        </div>
      </section>

      <!-- DESGLOSE MENSUAL -->
      <section class="mensual">
        <div class="mensual-header">
          <h2>Ingresos por mes</h2>
          <select v-model.number="anioSeleccionado" @change="cambiarAnio" class="select-anio">
            <option v-for="anio in aniosDisponibles" :key="anio" :value="anio">{{ anio }}</option>
          </select>
        </div>
        <p class="ayuda">Solo suman los eventos marcados como <strong>Realizado</strong>. Tocá un mes para ver sus eventos.</p>

        <div class="lista-meses">
          <button
            v-for="m in resumenMensual"
            :key="m.numero"
            class="fila-mes"
            :class="{ activo: mesSeleccionado === m.numero, vacio: m.total === 0 && m.porCobrar === 0 }"
            @click="seleccionarMes(m.numero)"
          >
            <span class="mes-nombre">{{ m.nombre }}</span>
            <span class="mes-barra"><span class="mes-relleno" :style="{ width: anchoBarra(m.total) }"></span></span>
            <span class="mes-monto">
              {{ formatearDinero(m.total) }}
              <small v-if="m.cantidad">{{ m.cantidad }} show{{ m.cantidad === 1 ? '' : 's' }}</small>
              <small v-if="m.porCobrar" class="mes-pendiente">+{{ formatearDinero(m.porCobrar) }} por cobrar</small>
            </span>
          </button>
        </div>
        <div class="total-anio">
          <span>Total {{ anioSeleccionado }} · {{ showsAnio }} show{{ showsAnio === 1 ? '' : 's' }}</span>
          <strong>{{ formatearDinero(totalAnio) }}</strong>
        </div>
      </section>

      <!-- AGENDA -->
      <section>
        <div class="agenda-header">
          <h2>{{ tituloAgenda }}</h2>
          <button v-if="mesSeleccionado" class="btn-link" @click="mesSeleccionado = null">Ver todo</button>
        </div>

        <div v-if="eventosVisibles.length === 0" class="vacio-msg">
          {{ mesSeleccionado ? 'No hay eventos en este mes.' : 'No hay eventos cargados en la agenda.' }}
        </div>
        <div v-else class="lista-eventos">
          <div v-for="evento in eventosVisibles" :key="evento.id" class="fila-evento">
            <div class="info-principal">
              <span class="fecha">{{ formatearFecha(evento.fecha) }} · {{ formatearHora(evento.hora) }}</span>
              <span class="cliente">{{ evento.cliente }}</span>
              <span class="show">{{ evento.show_nombre }}</span>
            </div>
            <div class="info-derecha">
              <span class="monto" :class="{ tachado: evento.estado === 'Cancelado' }">{{ formatearDinero(evento.monto) }}</span>
              <select :value="evento.estado" @change="cambiarEstado(evento, $event.target.value)" :class="claseEstado(evento.estado)">
                <option v-for="estado in ESTADOS" :key="estado" :value="estado">{{ estado }}</option>
              </select>
            </div>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.vista-eventos { max-width: 1000px; margin: 0 auto; }
.header-acciones { display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; margin-bottom: 1.5rem; border-bottom: 2px solid #eee; padding-bottom: 1rem; }
h1 { margin: 0; color: #2c3e50; }
h2 { margin: 0; color: #2c3e50; font-size: 1.25rem; }
section { margin-bottom: 2rem; }

.btn-toggle { background-color: #3498db; color: white; border: none; padding: 0.6rem 1.2rem; border-radius: 6px; cursor: pointer; font-weight: bold; }
.btn-toggle:hover { background-color: #2980b9; }

/* Formulario */
.formulario-crear { background: #f8f9fa; padding: 1.5rem; border-radius: 8px; margin-bottom: 2rem; border: 1px solid #ddd; }
.formulario-crear h3 { margin-top: 0; }
.inputs-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 1rem; margin-bottom: 1rem; }
.inputs-grid.tres { grid-template-columns: repeat(3, 1fr); }
input, select, textarea { width: 100%; padding: 0.8rem; border: 1px solid #ccc; border-radius: 4px; box-sizing: border-box; font-family: inherit; font-size: 1rem; background: white; }
.input-full { margin-bottom: 1rem; }
textarea { min-height: 80px; resize: vertical; margin-bottom: 1rem; }
.aviso { color: #c0392b; font-size: 0.9rem; margin: 0 0 1rem; }

.btn-guardar { background-color: #42b983; color: white; border: none; padding: 0.8rem 1.5rem; border-radius: 6px; cursor: pointer; font-weight: bold; }
.btn-guardar:disabled { background-color: #a0d9c0; cursor: not-allowed; }

/* Resumen KPI */
.resumen { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; }
.kpi { background: white; border: 1px solid #eee; border-radius: 10px; padding: 1.1rem 1.25rem; display: flex; flex-direction: column; gap: 0.25rem; box-shadow: 0 2px 6px rgba(0,0,0,0.04); min-width: 0; }
.kpi-label { color: #666; font-size: 0.9rem; }
.kpi-valor { font-size: 1.6rem; color: #2c3e50; overflow-wrap: anywhere; }
.kpi-detalle { color: #888; font-size: 0.85rem; }
.kpi-total { background: #eafaf1; border-color: #b7e4c7; }
.kpi-total .kpi-valor { color: #1e7a46; }
.kpi-pendiente .kpi-valor { color: #b9770e; }

/* Desglose mensual */
.mensual { background: white; border: 1px solid #eee; border-radius: 10px; padding: 1.25rem; box-shadow: 0 2px 6px rgba(0,0,0,0.04); }
.mensual-header { display: flex; justify-content: space-between; align-items: center; gap: 1rem; }
.select-anio { width: auto; padding: 0.4rem 0.8rem; font-weight: bold; }
.ayuda { color: #888; font-size: 0.85rem; margin: 0.5rem 0 1rem; }

.lista-meses { display: flex; flex-direction: column; gap: 0.25rem; }
.fila-mes { display: grid; grid-template-columns: 7rem 1fr 11rem; align-items: center; gap: 0.75rem; width: 100%; background: none; border: 1px solid transparent; border-radius: 6px; padding: 0.5rem 0.6rem; cursor: pointer; font: inherit; color: inherit; text-align: left; }
.fila-mes:hover { background: #f6f8fa; }
.fila-mes.activo { background: #eaf4fc; border-color: #3498db; }
.fila-mes.vacio { opacity: 0.55; }
.mes-nombre { font-weight: bold; color: #2c3e50; }
.mes-barra { height: 10px; background: #f0f2f4; border-radius: 5px; overflow: hidden; }
.mes-relleno { display: block; height: 100%; background: #42b983; border-radius: 5px; transition: width 0.3s; }
.mes-monto { text-align: right; font-weight: bold; color: #1e7a46; display: flex; flex-direction: column; line-height: 1.25; }
.mes-monto small { font-weight: normal; color: #888; font-size: 0.78rem; }
.mes-monto small.mes-pendiente { color: #b9770e; }

.total-anio { display: flex; justify-content: space-between; align-items: center; gap: 1rem; border-top: 2px solid #eee; margin-top: 0.75rem; padding: 0.75rem 0.6rem 0; color: #555; }
.total-anio strong { font-size: 1.2rem; color: #1e7a46; }

/* Agenda */
.agenda-header { display: flex; justify-content: space-between; align-items: center; gap: 1rem; margin-bottom: 1rem; }
.btn-link { background: none; border: none; color: #3498db; font-weight: bold; cursor: pointer; padding: 0.4rem; font-size: 0.95rem; }
.vacio-msg { color: #888; }

.lista-eventos { display: flex; flex-direction: column; gap: 0.8rem; }
.fila-evento { display: flex; justify-content: space-between; align-items: center; background: white; padding: 1rem 1.5rem; border-radius: 8px; box-shadow: 0 2px 6px rgba(0,0,0,0.05); border: 1px solid #eee; gap: 1rem; }
.info-principal { display: flex; flex-direction: column; gap: 0.2rem; min-width: 0; }
.info-derecha { display: flex; align-items: center; gap: 1rem; flex-shrink: 0; }
.fecha { font-weight: bold; color: #2c3e50; }
.cliente { color: #333; overflow-wrap: anywhere; }
.show { color: #777; font-size: 0.9rem; font-style: italic; }
.monto { font-weight: bold; color: #2c3e50; white-space: nowrap; }
.monto.tachado { text-decoration: line-through; color: #aaa; }

select.estado { font-weight: bold; border-width: 2px; cursor: pointer; width: auto; }
.estado-pendiente { border-color: #f39c12; color: #b9770e; }
.estado-confirmado { border-color: #3498db; color: #2471a3; }
.estado-realizado { border-color: #42b983; color: #1e7a46; }
.estado-cancelado { border-color: #e74c3c; color: #b03a2e; }

.error-msg { color: #e74c3c; }

/* ==================== RESPONSIVE ==================== */
@media (max-width: 768px) {
  .resumen { grid-template-columns: 1fr 1fr; }
  .kpi-total { grid-column: 1 / -1; }
  .inputs-grid.tres { grid-template-columns: 1fr 1fr; }
  .inputs-grid.tres input[type="number"] { grid-column: 1 / -1; }
  .fila-mes { grid-template-columns: 5.5rem 1fr 8.5rem; gap: 0.5rem; }
}

@media (max-width: 520px) {
  h1 { font-size: 1.5rem; }
  .btn-toggle, .btn-guardar { width: 100%; }
  .formulario-crear { padding: 1rem; }
  .inputs-grid { grid-template-columns: 1fr; }
  .kpi-valor { font-size: 1.35rem; }

  /* Cada mes en dos renglones: nombre + monto arriba, barra abajo */
  .fila-mes { grid-template-columns: 1fr auto; grid-template-areas: "nombre monto" "barra barra"; row-gap: 0.35rem; }
  .mes-nombre { grid-area: nombre; }
  .mes-monto { grid-area: monto; }
  .mes-barra { grid-area: barra; }

  .fila-evento { flex-direction: column; align-items: stretch; padding: 1rem; }
  .info-derecha { justify-content: space-between; }
}

@media (max-width: 380px) {
  .resumen { grid-template-columns: 1fr; }
}
</style>
