const express = require('express');
const cors = require('cors');
const http = require('http');
const socketIo = require('socket.io');
const moment = require('moment');
const { v4: uuidv4 } = require('uuid');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: ["http://localhost:3000", "http://localhost:3001"],
    methods: ["GET", "POST"]
  }
});

// Configuração CORS
app.use(cors());
app.use(express.json());

// Servir arquivos estáticos (HTML, CSS, JS)
app.use(express.static('public'));

// Configurações do medidor
const METER_CONFIG = {
  id: 1,
  name: 'Medidor Principal - EletroON',
  location: 'Sala de Controle Principal',
  type: 'Digital',
  manufacturer: 'EletroON Labs',
  model: 'ELETROON-2024',
  serialNumber: 'SN-ELETROON-001',
  firmware: 'v1.0.0',
  maxCurrent: 100, // Amperes
  maxVoltage: 220, // Volts
  maxPower: 22000, // Watts
  accuracy: '0.5%',
  calibrationDate: '2024-01-01',
  nextCalibration: '2025-01-01'
};

// Configurações de integração com o backend
const BACKEND_CONFIG = {
  url: 'http://localhost:3000',
  apiEndpoint: '/api/eletroon/medidor',
  enabled: true,
  retryInterval: 30000, // 30 segundos
  maxRetries: 3
};

// Estado atual do medidor (usando estrutura real do EletroON)
let meterState = {
  isOnline: true,
  isConnected: true,
  lastUpdate: new Date(),
  currentReading: {
    // Potência Ativa (W) - Fases A, B, C e Total
    pa: 1200.0,    // Fase A
    pb: 1100.0,    // Fase B  
    pc: 1110.0,    // Fase C
    pt: 3410.0,    // Total (calculado)
    
    // Potência Reativa (VAr) - Fases A, B, C e Total
    qa: 200.0,     // Fase A
    qb: 180.0,     // Fase B
    qc: 190.0,     // Fase C
    qt: 570.0,     // Total
    
    // Consumo Acumulado (kWh) - Fases A, B, C e Total
    epa_c: 1250.5, // Fase A
    epb_c: 1180.3, // Fase B
    epc_c: 1195.7, // Fase C
    ept_c: 3626.5, // Total
    
    // Geração Acumulada (kWh) - Fases A, B, C e Total
    epa_g: 0.0,    // Fase A
    epb_g: 0.0,    // Fase B
    epc_g: 0.0,    // Fase C
    ept_g: 0.0,    // Total
    
    // Corrente RMS (A) - Fases A, B, C
    iarms: 15.5,   // Fase A
    ibrms: 14.8,   // Fase B
    icrms: 15.0,   // Fase C
    
    // Tensão RMS (V) - Fases A, B, C
    uarms: 220.0,  // Fase A
    ubrms: 218.5,  // Fase B
    ucrms: 219.2,  // Fase C
    
    // Fator de Potência - Fases A, B, C e Total
    pfa: 0.95,     // Fase A
    pfb: 0.94,     // Fase B
    pfc: 0.95,     // Fase C
    pft: 0.95      // Total
  },
  alarms: [],
  events: [],
  status: 'normal',
  backendConnection: {
    isConnected: false,
    lastAttempt: null,
    retryCount: 0,
    lastSuccess: null,
    lastError: null
  }
};

// Histórico de leituras (últimas 24 horas)
let readingHistory = [];
let eventHistory = [];

// Função para enviar dados para o backend principal (simulando medidor real)
async function sendDataToBackend(reading) {
  if (!BACKEND_CONFIG.enabled) {
    return;
  }

  try {
    // Formato correto para o endpoint /api/eletroon/medidor
    // O backend espera um objeto com 'id' e os dados elétricos
    const payload = {
      id: METER_CONFIG.id,
      campo2: '0', // Campo obrigatório do backend
      pa: reading.pa,
      pb: reading.pb,
      pc: reading.pc,
      pt: reading.pt,
      qa: reading.qa,
      qb: reading.qb,
      qc: reading.qc,
      qt: reading.qt,
      epa_c: reading.epa_c,
      epb_c: reading.epb_c,
      epc_c: reading.epc_c,
      ept_c: reading.ept_c,
      epa_g: reading.epa_g,
      epb_g: reading.epb_g,
      epc_g: reading.epc_g,
      ept_g: reading.ept_g,
      iarms: reading.iarms,
      ibrms: reading.ibrms,
      icrms: reading.icrms,
      uarms: reading.uarms,
      ubrms: reading.ubrms,
      ucrms: reading.ucrms,
      pfa: reading.pfa,
      pfb: reading.pfb,
      pfc: reading.pfc,
      pft: reading.pft,
      campo29: '0' // Campo obrigatório do backend
    };

    const response = await fetch(`${BACKEND_CONFIG.url}${BACKEND_CONFIG.apiEndpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (response.ok) {
      meterState.backendConnection.isConnected = true;
      meterState.backendConnection.lastSuccess = new Date();
      meterState.backendConnection.retryCount = 0;
      meterState.backendConnection.lastError = null;
      
      console.log('✅ Dados enviados para o backend principal (medidor real)');
      
      // Emitir evento de sucesso via WebSocket
      io.emit('backend_status', {
        connected: true,
        message: 'Dados enviados com sucesso para o backend',
        timestamp: new Date()
      });
      
    } else {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
  } catch (error) {
    meterState.backendConnection.isConnected = false;
    meterState.backendConnection.lastError = error.message;
    meterState.backendConnection.retryCount++;
    
    console.log(`❌ Erro ao enviar dados para o backend: ${error.message}`);
    
    // Emitir evento de erro via WebSocket
    io.emit('backend_status', {
      connected: false,
      message: `Erro: ${error.message}`,
      timestamp: new Date()
    });
    
    // Tentar novamente se não excedeu o limite de tentativas
    if (meterState.backendConnection.retryCount < BACKEND_CONFIG.maxRetries) {
      setTimeout(() => {
        console.log(`🔄 Tentativa ${meterState.backendConnection.retryCount + 1} de ${BACKEND_CONFIG.maxRetries}`);
        sendDataToBackend(reading);
      }, BACKEND_CONFIG.retryInterval);
    }
  }
}

// Função para verificar conectividade com o backend
async function checkBackendConnection() {
  try {
    const response = await fetch(`${BACKEND_CONFIG.url}/api/health`, {
      method: 'GET',
      timeout: 5000
    });
    
    if (response.ok) {
      meterState.backendConnection.isConnected = true;
      meterState.backendConnection.lastSuccess = new Date();
      console.log('✅ Backend principal está disponível');
    } else {
      meterState.backendConnection.isConnected = false;
      console.log('❌ Backend principal não está respondendo corretamente');
    }
    
  } catch (error) {
    meterState.backendConnection.isConnected = false;
    meterState.backendConnection.lastError = error.message;
    console.log('❌ Backend principal não está acessível');
  }
}

// Simulação de variações reais (usando estrutura real do EletroON)
function simulateRealTimeData() {
  const now = new Date();
  
  // Simular variações de tensão (±5V) para cada fase
  meterState.currentReading.uarms = 220 + (Math.random() - 0.5) * 10;
  meterState.currentReading.ubrms = 218.5 + (Math.random() - 0.5) * 10;
  meterState.currentReading.ucrms = 219.2 + (Math.random() - 0.5) * 10;
  
  // Simular variações de corrente (±2A) para cada fase
  meterState.currentReading.iarms = 15.5 + (Math.random() - 0.5) * 4;
  meterState.currentReading.ibrms = 14.8 + (Math.random() - 0.5) * 4;
  meterState.currentReading.icrms = 15.0 + (Math.random() - 0.5) * 4;
  
  // Simular variações de fator de potência (±0.05) para cada fase
  meterState.currentReading.pfa = 0.95 + (Math.random() - 0.5) * 0.1;
  meterState.currentReading.pfb = 0.94 + (Math.random() - 0.5) * 0.1;
  meterState.currentReading.pfc = 0.95 + (Math.random() - 0.5) * 0.1;
  
  // Limitar fator de potência entre 0.8 e 1.0
  meterState.currentReading.pfa = Math.max(0.8, Math.min(1.0, meterState.currentReading.pfa));
  meterState.currentReading.pfb = Math.max(0.8, Math.min(1.0, meterState.currentReading.pfb));
  meterState.currentReading.pfc = Math.max(0.8, Math.min(1.0, meterState.currentReading.pfc));
  
  // Calcular potência ativa para cada fase (P = V × I × cos φ)
  meterState.currentReading.pa = meterState.currentReading.uarms * meterState.currentReading.iarms * meterState.currentReading.pfa;
  meterState.currentReading.pb = meterState.currentReading.ubrms * meterState.currentReading.ibrms * meterState.currentReading.pfb;
  meterState.currentReading.pc = meterState.currentReading.ucrms * meterState.currentReading.icrms * meterState.currentReading.pfc;
  
  // Calcular potência total
  meterState.currentReading.pt = meterState.currentReading.pa + meterState.currentReading.pb + meterState.currentReading.pc;
  
  // Calcular fator de potência total
  meterState.currentReading.pft = (meterState.currentReading.pa + meterState.currentReading.pb + meterState.currentReading.pc) / 
                                  Math.sqrt(Math.pow(meterState.currentReading.pa + meterState.currentReading.pb + meterState.currentReading.pc, 2) + 
                                          Math.pow(meterState.currentReading.qa + meterState.currentReading.qb + meterState.currentReading.qc, 2));
  
  // Simular potência reativa (varia menos que a ativa)
  meterState.currentReading.qa = 200 + (Math.random() - 0.5) * 40;
  meterState.currentReading.qb = 180 + (Math.random() - 0.5) * 40;
  meterState.currentReading.qc = 190 + (Math.random() - 0.5) * 40;
  meterState.currentReading.qt = meterState.currentReading.qa + meterState.currentReading.qb + meterState.currentReading.qc;
  
  // Incrementar energia consumida (baseado na potência total)
  const timeDiff = (now - meterState.lastUpdate) / (1000 * 60 * 60); // horas
  meterState.currentReading.epa_c += (meterState.currentReading.pa / 1000) * timeDiff;
  meterState.currentReading.epb_c += (meterState.currentReading.pb / 1000) * timeDiff;
  meterState.currentReading.epc_c += (meterState.currentReading.pc / 1000) * timeDiff;
  meterState.currentReading.ept_c += (meterState.currentReading.pt / 1000) * timeDiff;
  
  meterState.lastUpdate = now;
  
  // Adicionar à história
  readingHistory.push({
    timestamp: now,
    ...meterState.currentReading
  });
  
  // Manter apenas últimas 1440 leituras (24 horas com 1 minuto de intervalo)
  if (readingHistory.length > 1440) {
    readingHistory.shift();
  }
  
  // ENVIAR DADOS PARA O BACKEND (como um medidor real faria)
  sendDataToBackend(meterState.currentReading);
  
  // Simular eventos aleatórios
  if (Math.random() < 0.01) { // 1% de chance por minuto
    generateRandomEvent();
  }
  
  // Simular alarmes
  checkForAlarms();
}

// Gerar eventos aleatórios
function generateRandomEvent() {
  const events = [
    { type: 'power_quality', severity: 'info', message: 'Variação de tensão detectada', data: { voltage: meterState.currentReading.voltage } },
    { type: 'maintenance', severity: 'warning', message: 'Manutenção preventiva recomendada', data: { daysSinceCalibration: moment().diff(meterState.calibrationDate, 'days') } },
    { type: 'performance', severity: 'info', message: 'Eficiência energética otimizada', data: { powerFactor: meterState.currentReading.powerFactor } },
    { type: 'system', severity: 'info', message: 'Sincronização de dados realizada', data: { timestamp: new Date() } }
  ];
  
  const randomEvent = events[Math.floor(Math.random() * events.length)];
  const event = {
    id: uuidv4(),
    timestamp: new Date(),
    ...randomEvent
  };
  
  eventHistory.push(event);
  
  // Manter apenas últimos 100 eventos
  if (eventHistory.length > 100) {
    eventHistory.shift();
  }
  
  // Emitir evento via WebSocket
  io.emit('meter_event', event);
}

// Verificar alarmes (usando estrutura real do EletroON)
function checkForAlarms() {
  const alarms = [];
  
  // Alarme de tensão alta - Fase A
  if (meterState.currentReading.uarms > 235) {
    alarms.push({
      id: uuidv4(),
      type: 'voltage_high_phase_a',
      severity: 'warning',
      message: 'Tensão da Fase A acima do normal',
      data: { voltage: meterState.currentReading.uarms, threshold: 235, phase: 'A' },
      timestamp: new Date(),
      acknowledged: false
    });
  }
  
  // Alarme de tensão baixa - Fase A
  if (meterState.currentReading.uarms < 205) {
    alarms.push({
      id: uuidv4(),
      type: 'voltage_low_phase_a',
      severity: 'warning',
      message: 'Tensão da Fase A abaixo do normal',
      data: { voltage: meterState.currentReading.uarms, threshold: 205, phase: 'A' },
      timestamp: new Date(),
      acknowledged: false
    });
  }
  
  // Alarme de corrente alta - Fase A
  if (meterState.currentReading.iarms > 80) {
    alarms.push({
      id: uuidv4(),
      type: 'current_high_phase_a',
      severity: 'critical',
      message: 'Corrente da Fase A muito alta - risco de sobrecarga',
      data: { current: meterState.currentReading.iarms, threshold: 80, phase: 'A' },
      timestamp: new Date(),
      acknowledged: false
    });
  }
  
  // Alarme de potência total alta
  if (meterState.currentReading.pt > 20000) {
    alarms.push({
      id: uuidv4(),
      type: 'power_high_total',
      severity: 'warning',
      message: 'Potência total muito alta',
      data: { power: meterState.currentReading.pt, threshold: 20000 },
      timestamp: new Date(),
      acknowledged: false
    });
  }
  
  // Alarme de fator de potência baixo
  if (meterState.currentReading.pft < 0.85) {
    alarms.push({
      id: uuidv4(),
      type: 'power_factor_low',
      severity: 'warning',
      message: 'Fator de potência muito baixo',
      data: { powerFactor: meterState.currentReading.pft, threshold: 0.85 },
      timestamp: new Date(),
      acknowledged: false
    });
  }
  
  // Adicionar novos alarmes
  alarms.forEach(alarm => {
    if (!meterState.alarms.find(a => a.type === alarm.type && !a.acknowledged)) {
      meterState.alarms.push(alarm);
      io.emit('meter_alarm', alarm);
    }
  });
  
  // Limpar alarmes antigos (mais de 24 horas)
  meterState.alarms = meterState.alarms.filter(alarm => 
    moment().diff(alarm.timestamp, 'hours') < 24
  );
}

// Rota para a página inicial
app.get('/', (req, res) => {
  res.sendFile(__dirname + '/public/index.html');
});

// Rotas da API REST
app.get('/api/meter/status', (req, res) => {
  res.json({
    success: true,
    data: {
      config: METER_CONFIG,
      state: meterState,
      timestamp: new Date()
    }
  });
});

// Rota para verificar status da conexão com o backend
app.get('/api/meter/backend-status', (req, res) => {
  res.json({
    success: true,
    data: {
      backendConnection: meterState.backendConnection,
      backendConfig: BACKEND_CONFIG,
      timestamp: new Date()
    }
  });
});

// Rota para testar conexão com o backend
app.post('/api/meter/test-backend', async (req, res) => {
  try {
    await checkBackendConnection();
    res.json({
      success: true,
      message: 'Teste de conexão realizado',
      data: {
        backendConnection: meterState.backendConnection,
        timestamp: new Date()
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
      timestamp: new Date()
    });
  }
});

app.get('/api/meter/readings', (req, res) => {
  const { limit = 100, from, to } = req.query;
  
  let filteredReadings = readingHistory;
  
  if (from) {
    filteredReadings = filteredReadings.filter(r => r.timestamp >= new Date(from));
  }
  
  if (to) {
    filteredReadings = filteredReadings.filter(r => r.timestamp <= new Date(to));
  }
  
  const limitedReadings = filteredReadings.slice(-parseInt(limit));
  
  res.json({
    success: true,
    data: {
      readings: limitedReadings,
      total: limitedReadings.length,
      timestamp: new Date()
    }
  });
});

app.get('/api/meter/events', (req, res) => {
  const { limit = 50, type, severity } = req.query;
  
  let filteredEvents = eventHistory;
  
  if (type) {
    filteredEvents = filteredEvents.filter(e => e.type === type);
  }
  
  if (severity) {
    filteredEvents = filteredEvents.filter(e => e.severity === severity);
  }
  
  const limitedEvents = filteredEvents.slice(-parseInt(limit));
  
  res.json({
    success: true,
    data: {
      events: limitedEvents,
      total: limitedEvents.length,
      timestamp: new Date()
    }
  });
});

app.get('/api/meter/alarms', (req, res) => {
  const { acknowledged } = req.query;
  
  let filteredAlarms = meterState.alarms;
  
  if (acknowledged !== undefined) {
    filteredAlarms = filteredAlarms.filter(a => a.acknowledged === (acknowledged === 'true'));
  }
  
  res.json({
    success: true,
    data: {
      alarms: filteredAlarms,
      total: filteredAlarms.length,
      timestamp: new Date()
    }
  });
});

app.post('/api/meter/alarms/:id/acknowledge', (req, res) => {
  const { id } = req.params;
  const alarm = meterState.alarms.find(a => a.id === id);
  
  if (!alarm) {
    return res.status(404).json({
      success: false,
      error: 'Alarme não encontrado'
    });
  }
  
  alarm.acknowledged = true;
  alarm.acknowledgedAt = new Date();
  
  res.json({
    success: true,
    data: {
      alarm,
      timestamp: new Date()
    }
  });
});

app.post('/api/meter/control', (req, res) => {
  const { action, parameters } = req.body;
  
  switch (action) {
    case 'restart':
      meterState.isOnline = false;
      setTimeout(() => {
        meterState.isOnline = true;
        meterState.status = 'restarting';
        io.emit('meter_status_change', { status: 'restarting', timestamp: new Date() });
        
        setTimeout(() => {
          meterState.status = 'normal';
          io.emit('meter_status_change', { status: 'normal', timestamp: new Date() });
        }, 5000);
      }, 2000);
      
      res.json({
        success: true,
        message: 'Reinicialização iniciada',
        timestamp: new Date()
      });
      break;
      
    case 'calibrate':
      meterState.status = 'calibrating';
      io.emit('meter_status_change', { status: 'calibrating', timestamp: new Date() });
      
      setTimeout(() => {
        meterState.status = 'normal';
        meterState.calibrationDate = new Date();
        io.emit('meter_status_change', { status: 'normal', timestamp: new Date() });
      }, 10000);
      
      res.json({
        success: true,
        message: 'Calibração iniciada',
        timestamp: new Date()
      });
      break;
      
    case 'test_mode':
      meterState.status = 'test_mode';
      io.emit('meter_status_change', { status: 'test_mode', timestamp: new Date() });
      
      res.json({
        success: true,
        message: 'Modo de teste ativado',
        timestamp: new Date()
      });
      break;
      
    default:
      res.status(400).json({
        success: false,
        error: 'Ação não reconhecida'
      });
  }
});

// WebSocket connections
io.on('connection', (socket) => {
  console.log(`Cliente conectado: ${socket.id}`);
  
  // Enviar estado atual
  socket.emit('meter_connected', {
    config: METER_CONFIG,
    state: meterState,
    timestamp: new Date()
  });
  
  // Enviar histórico recente
  socket.emit('meter_history', {
    readings: readingHistory.slice(-100),
    events: eventHistory.slice(-50),
    alarms: meterState.alarms,
    timestamp: new Date()
  });
  
  // Solicitar leituras em tempo real
  socket.on('subscribe_readings', (interval = 1000) => {
    const readingInterval = setInterval(() => {
      socket.emit('meter_reading', {
        ...meterState.currentReading,
        timestamp: new Date()
      });
    }, interval);
    
    socket.on('disconnect', () => {
      clearInterval(readingInterval);
    });
  });
  
  // Solicitar eventos em tempo real
  socket.on('subscribe_events', () => {
    // Os eventos já são emitidos globalmente
  });
  
  // Solicitar alarmes em tempo real
  socket.on('subscribe_alarms', () => {
    // Os alarmes já são emitidos globalmente
  });
  
  // Desconexão
  socket.on('disconnect', () => {
    console.log(`Cliente desconectado: ${socket.id}`);
  });
});

// Inicializar dados simulados (usando estrutura real do EletroON)
function initializeSimulatedData() {
  const now = new Date();
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  
  // Gerar histórico de 24 horas
  for (let i = 0; i < 1440; i++) {
    const timestamp = new Date(oneDayAgo.getTime() + i * 60 * 1000);
    
    // Simular dados para cada fase
    const uarms = 220 + (Math.random() - 0.5) * 10;
    const ubrms = 218.5 + (Math.random() - 0.5) * 10;
    const ucrms = 219.2 + (Math.random() - 0.5) * 10;
    
    const iarms = 15.5 + (Math.random() - 0.5) * 4;
    const ibrms = 14.8 + (Math.random() - 0.5) * 4;
    const icrms = 15.0 + (Math.random() - 0.5) * 4;
    
    const pfa = 0.95 + (Math.random() - 0.5) * 0.1;
    const pfb = 0.94 + (Math.random() - 0.5) * 0.1;
    const pfc = 0.95 + (Math.random() - 0.5) * 0.1;
    
    // Calcular potências
    const pa = uarms * iarms * pfa;
    const pb = ubrms * ibrms * pfb;
    const pc = ucrms * icrms * pfc;
    const pt = pa + pb + pc;
    
    // Simular potência reativa
    const qa = 200 + (Math.random() - 0.5) * 40;
    const qb = 180 + (Math.random() - 0.5) * 40;
    const qc = 190 + (Math.random() - 0.5) * 40;
    const qt = qa + qb + qc;
    
    // Energia acumulada (baseada no tempo)
    const baseEnergy = 1000 + (i * 0.5);
    const epa_c = baseEnergy + (Math.random() - 0.5) * 10;
    const epb_c = baseEnergy * 0.95 + (Math.random() - 0.5) * 10;
    const epc_c = baseEnergy * 0.96 + (Math.random() - 0.5) * 10;
    const ept_c = epa_c + epb_c + epc_c;
    
    readingHistory.push({
      timestamp,
      // Potência Ativa
      pa, pb, pc, pt,
      // Potência Reativa
      qa, qb, qc, qt,
      // Consumo Acumulado
      epa_c, epb_c, epc_c, ept_c,
      // Geração Acumulada (sempre 0 para consumo)
      epa_g: 0, epb_g: 0, epc_g: 0, ept_g: 0,
      // Corrente RMS
      iarms, ibrms, icrms,
      // Tensão RMS
      uarms, ubrms, ucrms,
      // Fator de Potência
      pfa, pfb, pfc, pft: (pa + pb + pc) / Math.sqrt(Math.pow(pa + pb + pc, 2) + Math.pow(qa + qb + qc, 2))
    });
  }
  
  // Definir energia inicial
  meterState.currentReading.epa_c = readingHistory[readingHistory.length - 1].epa_c;
  meterState.currentReading.epb_c = readingHistory[readingHistory.length - 1].epb_c;
  meterState.currentReading.epc_c = readingHistory[readingHistory.length - 1].epc_c;
  meterState.currentReading.ept_c = readingHistory[readingHistory.length - 1].ept_c;
  
  console.log('Dados simulados do EletroON inicializados com sucesso!');
}

// Iniciar simulação em tempo real
function startRealTimeSimulation() {
  // Atualizar dados a cada minuto
  setInterval(simulateRealTimeData, 60000);
  
  // Primeira atualização
  simulateRealTimeData();
  
  console.log('Simulação em tempo real iniciada!');
}

// Inicializar servidor
const PORT = process.env.PORT || 5001;

server.listen(PORT, () => {
  console.log(`🚀 Medidor Artificial iniciado na porta ${PORT}`);
  console.log(`📊 API REST: http://localhost:${PORT}/api`);
  console.log(`🔌 WebSocket: ws://localhost:${PORT}`);
  console.log(`🎮 Painel de Controle: http://localhost:${PORT}`);
  console.log('');
  console.log('📋 Funcionalidades disponíveis:');
  console.log('   • Simulação de leituras em tempo real');
  console.log('   • API REST completa');
  console.log('   • WebSocket para atualizações em tempo real');
  console.log('   • Geração de eventos e alarmes');
  console.log('   • Histórico de 24 horas');
  console.log('   • Controles de teste');
  console.log('   • 🔄 ENVIO AUTOMÁTICO para o backend (medidor real)');
  console.log('');
  
  // Inicializar dados
  initializeSimulatedData();
  startRealTimeSimulation();
  
  // Verificar conexão com o backend após 5 segundos
  setTimeout(() => {
    console.log('🔍 Verificando conexão com o backend principal...');
    checkBackendConnection();
  }, 5000);
  
  // Verificar conexão com o backend a cada 5 minutos
  setInterval(() => {
    checkBackendConnection();
  }, 5 * 60 * 1000);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🛑 Encerrando medidor artificial...');
  server.close(() => {
    console.log('✅ Servidor encerrado com sucesso');
    process.exit(0);
  });
});

process.on('SIGTERM', () => {
  console.log('\n🛑 Encerrando medidor artificial...');
  server.close(() => {
    console.log('✅ Servidor encerrado com sucesso');
    process.exit(0);
  });
});
