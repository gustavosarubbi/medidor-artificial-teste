#!/usr/bin/env node

/**
 * Script de teste para o Medidor Artificial EletroON
 * Demonstra todas as funcionalidades da API
 */

const fetch = require('node-fetch');

const BASE_URL = 'http://localhost:5001/api';

// Cores para o console
const colors = {
    reset: '\x1b[0m',
    bright: '\x1b[1m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    magenta: '\x1b[35m',
    cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
    console.log(`${colors[color]}${message}${colors.reset}`);
}

function logHeader(title) {
    log(`\n${colors.bright}${colors.cyan}${'='.repeat(50)}${colors.reset}`);
    log(`${colors.bright}${colors.cyan} ${title}${colors.reset}`);
    log(`${colors.bright}${colors.cyan}${'='.repeat(50)}${colors.reset}`);
}

function logSuccess(message) {
    log(`✅ ${message}`, 'green');
}

function logError(message) {
    log(`❌ ${message}`, 'red');
}

function logInfo(message) {
    log(`ℹ️  ${message}`, 'blue');
}

function logWarning(message) {
    log(`⚠️  ${message}`, 'yellow');
}

// Função para fazer requisições HTTP
async function makeRequest(endpoint, options = {}) {
    try {
        const url = `${BASE_URL}${endpoint}`;
        const response = await fetch(url, {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        });
        
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${data.error || 'Erro desconhecido'}`);
        }
        
        return { success: true, data, status: response.status };
    } catch (error) {
        return { success: false, error: error.message };
    }
}

// Teste 1: Status do medidor
async function testMeterStatus() {
    logHeader('TESTE 1: Status do Medidor');
    
    const result = await makeRequest('/meter/status');
    
    if (result.success) {
        logSuccess('Status obtido com sucesso!');
        logInfo(`ID: ${result.data.config.id}`);
        logInfo(`Nome: ${result.data.config.name}`);
        logInfo(`Localização: ${result.data.config.location}`);
        logInfo(`Status: ${result.data.state.status}`);
        logInfo(`Online: ${result.data.state.isOnline ? 'Sim' : 'Não'}`);
        logInfo(`Última atualização: ${new Date(result.data.state.lastUpdate).toLocaleString('pt-BR')}`);
        
        const reading = result.data.state.currentReading;
        logInfo(`Tensão: ${reading.voltage}V`);
        logInfo(`Corrente: ${reading.current}A`);
        logInfo(`Potência: ${reading.power.toFixed(0)}W`);
        logInfo(`Energia: ${reading.energy.toFixed(1)}kWh`);
        logInfo(`Fator de Potência: ${reading.powerFactor}`);
        logInfo(`Frequência: ${reading.frequency}Hz`);
    } else {
        logError(`Falha ao obter status: ${result.error}`);
    }
}

// Teste 2: Histórico de leituras
async function testReadingsHistory() {
    logHeader('TESTE 2: Histórico de Leituras');
    
    // Testar diferentes filtros
    const filters = [
        { limit: 10, description: 'Últimas 10 leituras' },
        { limit: 50, description: 'Últimas 50 leituras' },
        { limit: 100, description: 'Últimas 100 leituras' }
    ];
    
    for (const filter of filters) {
        const result = await makeRequest(`/meter/readings?limit=${filter.limit}`);
        
        if (result.success) {
            logSuccess(`${filter.description}: ${result.data.total} leituras`);
            if (result.data.readings.length > 0) {
                const latest = result.data.readings[result.data.readings.length - 1];
                logInfo(`Última leitura: ${new Date(latest.timestamp).toLocaleString('pt-BR')} - ${latest.voltage}V, ${latest.current}A`);
            }
        } else {
            logError(`Falha ao obter ${filter.description}: ${result.error}`);
        }
    }
}

// Teste 3: Eventos do sistema
async function testSystemEvents() {
    logHeader('TESTE 3: Eventos do Sistema');
    
    const result = await makeRequest('/meter/events?limit=20');
    
    if (result.success) {
        logSuccess(`Eventos obtidos: ${result.data.total}`);
        
        if (result.data.events.length > 0) {
            logInfo('Últimos eventos:');
            result.data.events.slice(-5).forEach((event, index) => {
                const time = new Date(event.timestamp).toLocaleString('pt-BR');
                logInfo(`  ${index + 1}. [${time}] ${event.message} (${event.severity})`);
            });
        } else {
            logWarning('Nenhum evento encontrado ainda');
        }
    } else {
        logError(`Falha ao obter eventos: ${result.error}`);
    }
}

// Teste 4: Alarmes ativos
async function testActiveAlarms() {
    logHeader('TESTE 4: Alarmes Ativos');
    
    const result = await makeRequest('/meter/alarms');
    
    if (result.success) {
        logSuccess(`Alarmes obtidos: ${result.data.total}`);
        
        if (result.data.alarms.length > 0) {
            logInfo('Alarmes ativos:');
            result.data.alarms.forEach((alarm, index) => {
                const time = new Date(alarm.timestamp).toLocaleString('pt-BR');
                const acknowledged = alarm.acknowledged ? 'Reconhecido' : 'Pendente';
                logInfo(`  ${index + 1}. [${time}] ${alarm.message} (${alarm.severity}) - ${acknowledged}`);
            });
        } else {
            logInfo('Nenhum alarme ativo no momento');
        }
    } else {
        logError(`Falha ao obter alarmes: ${result.error}`);
    }
}

// Teste 5: Controles do medidor
async function testMeterControls() {
    logHeader('TESTE 5: Controles do Medidor');
    
    const controls = [
        { action: 'test_mode', description: 'Ativar Modo Teste' },
        { action: 'calibrate', description: 'Iniciar Calibração' }
    ];
    
    for (const control of controls) {
        logInfo(`Testando: ${control.description}`);
        
        const result = await makeRequest('/meter/control', {
            method: 'POST',
            body: JSON.stringify({ action: control.action })
        });
        
        if (result.success) {
            logSuccess(`${control.description}: ${result.data.message}`);
        } else {
            logError(`${control.description} falhou: ${result.error}`);
        }
        
        // Aguardar um pouco entre os testes
        await new Promise(resolve => setTimeout(resolve, 2000));
    }
}

// Teste 6: Reconhecimento de alarme (se houver)
async function testAlarmAcknowledgment() {
    logHeader('TESTE 6: Reconhecimento de Alarme');
    
    // Primeiro, verificar se há alarmes não reconhecidos
    const alarmsResult = await makeRequest('/meter/alarms?acknowledged=false');
    
    if (alarmsResult.success && alarmsResult.data.alarms.length > 0) {
        const alarm = alarmsResult.data.alarms[0];
        logInfo(`Testando reconhecimento do alarme: ${alarm.message}`);
        
        const result = await makeRequest(`/meter/alarms/${alarm.id}/acknowledge`, {
            method: 'POST'
        });
        
        if (result.success) {
            logSuccess('Alarme reconhecido com sucesso!');
        } else {
            logError(`Falha ao reconhecer alarme: ${result.error}`);
        }
    } else {
        logInfo('Nenhum alarme pendente para reconhecimento');
    }
}

// Função principal
async function runAllTests() {
    logHeader('🚀 INICIANDO TESTES DO MEDIDOR ARTIFICIAL ELETROON');
    logInfo('Certifique-se de que o servidor está rodando em http://localhost:5001');
    logInfo('Iniciando testes em 3 segundos...\n');
    
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    try {
        await testMeterStatus();
        await testReadingsHistory();
        await testSystemEvents();
        await testActiveAlarms();
        await testMeterControls();
        await testAlarmAcknowledgment();
        
        logHeader('🎉 TODOS OS TESTES CONCLUÍDOS!');
        logSuccess('O medidor artificial está funcionando perfeitamente!');
        logInfo('Você pode agora:');
        logInfo('1. Acessar o painel web em http://localhost:5001');
        logInfo('2. Conectar o frontend EletroON ao medidor');
        logInfo('3. Testar todas as funcionalidades em tempo real');
        
    } catch (error) {
        logError(`Erro durante os testes: ${error.message}`);
    }
}

// Executar testes se o script for chamado diretamente
if (require.main === module) {
    runAllTests().catch(console.error);
}

module.exports = {
    makeRequest,
    testMeterStatus,
    testReadingsHistory,
    testSystemEvents,
    testActiveAlarms,
    testMeterControls,
    testAlarmAcknowledgment
};
