# ⚡ EletroON - Medidor ID: 1

Sistema de simulação de medidor elétrico com **estrutura real** do projeto EletroON para desenvolvimento e testes. Utiliza o mesmo schema de dados do banco PostgreSQL.

## 🚀 Funcionalidades

### 📊 Simulação de Medidor Elétrico (Estrutura Real EletroON)
- **Leituras em Tempo Real**: Tensão, corrente, potência ativa/reativa, energia acumulada por fase
- **Sistema Trifásico**: Dados separados para fases A, B e C + totais
- **Histórico de 24 Horas**: Dados simulados com variações realistas baseadas em fórmulas elétricas
- **Geração de Eventos**: Eventos automáticos de qualidade de energia, manutenção e performance
- **Sistema de Alarmes**: Alarmes inteligentes para tensão, corrente, potência e fator de potência
- **Variações Realistas**: Simulação de flutuações naturais nos parâmetros elétricos
- **🔄 ENVIO AUTOMÁTICO**: Dados enviados automaticamente para o backend principal (como medidor real)

### 🔌 API REST Completa
- `GET /api/meter/status` - Status completo do medidor
- `GET /api/meter/readings` - Histórico de leituras com filtros
- `GET /api/meter/events` - Lista de eventos com filtros
- `GET /api/meter/alarms` - Alarmes ativos
- `POST /api/meter/alarms/:id/acknowledge` - Reconhecer alarme
- `POST /api/meter/control` - Controles do medidor

### 🌐 WebSocket em Tempo Real
- Conexão automática com o frontend
- Transmissão de leituras em tempo real
- Notificações de eventos e alarmes
- Mudanças de status do sistema
- Histórico inicial ao conectar

### 🎮 Painel de Controle Web
- Interface moderna e responsiva
- Gráficos em tempo real (Chart.js)
- Controles de teste (reiniciar, calibrar, modo teste)
- Configurações de simulação
- Visualização de eventos e alarmes

## 🛠️ Instalação e Configuração

### Pré-requisitos
- Node.js 16+ 
- npm ou yarn

### 1. Instalar Dependências
```bash
cd medidor-artificial-teste
npm install
```

### 2. Configurar Variáveis de Ambiente (Opcional)
Copiar `env.example` para `.env` e configurar:
```env
# Porta do servidor
PORT=5001

# Configurações de simulação
UPDATE_INTERVAL=60000
EVENT_PROBABILITY=0.01

# Limites de alarme
VOLTAGE_HIGH_THRESHOLD=235
VOLTAGE_LOW_THRESHOLD=205
CURRENT_HIGH_THRESHOLD=80
TEMPERATURE_HIGH_THRESHOLD=35
```

### 3. Iniciar o Servidor
```bash
# Desenvolvimento (com auto-reload)
npm run dev

# Produção
npm start
```

### 4. Acessar o Sistema
- **🎮 Painel de Controle**: http://localhost:5001
- **📊 API REST**: http://localhost:5001/api
- **🔌 WebSocket**: ws://localhost:5001

## 📊 Estrutura de Dados (Schema Real EletroON)

### 🔌 Campos Simulados
O medidor gera dados no **mesmo formato** do banco PostgreSQL:

```typescript
// Potência Ativa (W) - Fases A, B, C e Total
pa: Float, pb: Float, pc: Float, pt: Float

// Potência Reativa (VAr) - Fases A, B, C e Total  
qa: Float, qb: Float, qc: Float, qt: Float

// Consumo Acumulado (kWh) - Fases A, B, C e Total
epa_c: Float, epb_c: Float, epc_c: Float, ept_c: Float

// Geração Acumulada (kWh) - Fases A, B, C e Total
epa_g: Float, epb_g: Float, epc_g: Float, ept_g: Float

// Corrente RMS (A) - Fases A, B, C
iarms: Float, ibrms: Float, icrms: Float

// Tensão RMS (V) - Fases A, B, C
uarms: Float, ubrms: Float, ucrms: Float

// Fator de Potência - Fases A, B, C e Total
pfa: Float, pfb: Float, pfc: Float, pft: Float
```

### 🧮 Cálculos Automáticos
- **Potência Total**: `pt = pa + pb + pc`
- **Fator de Potência Total**: Calculado automaticamente
- **Energia Acumulada**: Incrementa baseado na potência atual

## 📱 Como Usar

### 1. Iniciar o Medidor EletroON
```bash
npm run dev
```

### 2. Acessar o Painel de Controle
Abra http://localhost:5001 no navegador

### 3. Conectar o Frontend EletroON
Configure o frontend para usar:
- **API Base URL**: `http://localhost:5001/api`
- **WebSocket URL**: `ws://localhost:5001`

### 4. Testar Funcionalidades
- **Leituras**: Dados atualizados automaticamente a cada minuto
- **Eventos**: Gerados aleatoriamente (1% de chance por minuto)
- **Alarmes**: Ativados quando parâmetros excedem limites
- **Controles**: Teste reinicialização, calibração e modo teste
- **🔄 Integração Backend**: Dados enviados automaticamente para o backend principal

## 🔄 **Integração Automática com Backend (Medidor Real)**

### **Como Funciona:**
O medidor artificial agora **funciona como um medidor real**, enviando dados automaticamente para o backend principal:

1. **Envio Automático**: A cada minuto, os dados são enviados para `http://localhost:3000/api/eletroon/medidor`
2. **Tentativas de Reconexão**: Se o backend estiver offline, o medidor tenta reconectar automaticamente
3. **Status em Tempo Real**: O painel mostra o status da conexão com o backend
4. **Sem Configuração**: Funciona automaticamente sem precisar configurar nada no backend

### **Endpoint do Backend:**
```
POST http://localhost:3000/api/eletroon/medidor
Content-Type: application/json

{
  "id": 1,
  "campo2": "0",
  "pa": 1200.0,
  "pb": 1100.0,
  "pc": 1110.0,
  "pt": 3410.0,
  "qa": 200.0,
  "qb": 180.0,
  "qc": 190.0,
  "qt": 570.0,
  "epa_c": 1250.5,
  "epb_c": 1180.3,
  "epc_c": 1195.7,
  "ept_c": 3626.5,
  "epa_g": 0.0,
  "epb_g": 0.0,
  "epc_g": 0.0,
  "ept_g": 0.0,
  "iarms": 15.5,
  "ibrms": 14.8,
  "icrms": 15.0,
  "uarms": 220.0,
  "ubrms": 218.5,
  "ucrms": 219.2,
  "pfa": 0.95,
  "pfb": 0.94,
  "pfc": 0.95,
  "pft": 0.95,
  "campo29": "0"
}
```

### **Monitoramento da Conexão:**
- **Status da Conexão**: Conectado/Desconectado
- **Última Tentativa**: Timestamp da última tentativa de envio
- **Último Sucesso**: Timestamp do último envio bem-sucedido
- **Contador de Tentativas**: Número de tentativas de reconexão
- **Botão de Teste**: Testar manualmente a conexão com o backend

## 🔧 Controles Disponíveis

### Botões de Controle
- **🔄 Reiniciar**: Simula reinicialização do medidor
- **⚙️ Calibrar**: Ativa modo de calibração (10 segundos)
- **🧪 Modo Teste**: Ativa modo de teste especial

### Configurações
- **Intervalo de Atualização**: 100ms a 10s para leituras em tempo real
- **Simulação de Eventos**: Ativar/desativar geração automática

## 📊 Parâmetros Simulados

### Leituras Elétricas
- **Tensão**: 220V ± 5V (variação realista)
- **Corrente**: 15A ± 2A (variação realista)
- **Potência**: Calculada automaticamente (V × A × FP)
- **Fator de Potência**: 0.95 ± 0.05
- **Frequência**: 60Hz ± 0.2Hz
- **Energia**: Incrementada continuamente (kWh)
- **Demanda**: Média móvel da potência

### Condições Ambientais
- **Temperatura**: 25°C ± 10°C
- **Umidade**: 45% ± 20%

### Limites de Alarme
- **Tensão Alta**: > 235V
- **Tensão Baixa**: < 205V
- **Corrente Alta**: > 80A
- **Temperatura Alta**: > 35°C

## 🌐 Integração com Frontend

### Configuração do Frontend
```typescript
// Configuração da API
const API_BASE_URL = 'http://localhost:5001/api';

// Configuração do WebSocket
const socket = io('http://localhost:5001');

// Exemplo de uso
const response = await fetch(`${API_BASE_URL}/meter/status`);
const meterData = await response.json();
```

### Eventos WebSocket
```typescript
socket.on('meter_reading', (reading) => {
  console.log('Nova leitura:', reading);
});

socket.on('meter_event', (event) => {
  console.log('Novo evento:', event);
});

socket.on('meter_alarm', (alarm) => {
  console.log('Novo alarme:', alarm);
});
```

## 📁 Estrutura do Projeto

```
medidor-artificial-teste/
├── server.js              # Servidor principal
├── package.json           # Dependências e scripts
├── env.example            # Configurações de exemplo
├── public/
│   └── index.html        # Painel de controle web
├── README.md             # Esta documentação
└── .env                  # Variáveis de ambiente (criar)
```

## 🧪 Cenários de Teste

### 1. Teste de Conectividade
- Verificar conexão WebSocket
- Testar API REST
- Validar respostas de erro

### 2. Teste de Dados em Tempo Real
- Monitorar atualizações automáticas
- Verificar precisão dos cálculos
- Testar diferentes intervalos de atualização

### 3. Teste de Eventos e Alarmes
- Simular condições de alarme
- Verificar notificações em tempo real
- Testar reconhecimento de alarmes

### 4. Teste de Controles
- Reinicialização do sistema
- Modo de calibração
- Modo de teste

### 5. Teste de Performance
- Múltiplas conexões simultâneas
- Volume de dados transmitidos
- Latência de resposta

## 🔍 Debugging e Logs

### Logs do Servidor
```bash
# Iniciar com logs detalhados
DEBUG=* npm run dev

# Logs específicos
DEBUG=socket.io* npm run dev
```

### Console do Navegador
- Verificar conexão WebSocket
- Monitorar eventos recebidos
- Debugar erros de API

### Ferramentas de Desenvolvimento
- **Network Tab**: Monitorar requisições API
- **WebSocket**: Verificar mensagens em tempo real
- **Console**: Logs e erros JavaScript

## 🚨 Solução de Problemas

### Problema: Servidor não inicia
```bash
# Verificar porta disponível
netstat -an | findstr :5001

# Usar porta alternativa
PORT=5002 npm run dev
```

### Problema: Frontend não conecta
- Verificar CORS no servidor
- Confirmar URLs corretas
- Verificar firewall/antivírus

### Problema: Dados não atualizam
- Verificar conexão WebSocket
- Confirmar subscrição aos eventos
- Verificar console do navegador

### Problema: Painel não carrega
- Verificar se arquivo `public/index.html` existe
- Confirmar configuração de arquivos estáticos
- Verificar logs do servidor

## 🗑️ Como Excluir

Para remover completamente o medidor artificial:

```bash
# Parar o servidor (Ctrl+C)
# Navegar para a pasta pai
cd ..

# Excluir a pasta
rmdir /s medidor-artificial-teste
```

## 📈 Próximos Passos

### Melhorias Futuras
- [ ] Interface de configuração avançada
- [ ] Mais tipos de medidores
- [ ] Simulação de falhas
- [ ] Métricas de performance
- [ ] Logs estruturados
- [ ] Testes automatizados

### Integração com CI/CD
- [ ] Docker container
- [ ] GitHub Actions
- [ ] Testes automatizados
- [ ] Deploy automático

## 📞 Suporte

Para dúvidas ou problemas:
- Verificar logs do servidor
- Consultar console do navegador
- Verificar documentação da API
- Testar endpoints individualmente

## 🎯 **Resumo das Portas**

| Porta | Serviço | Descrição |
|-------|---------|-----------|
| **3000** | Backend Principal | API NestJS (api-eletroon) |
| **3001** | Frontend Principal | Interface Next.js (eletroon-frontend) |
| **5001** | Medidor EletroON ID:1 | Simulador + Painel de Controle |

### 🔍 **Por que aparecia "Frontend: http://localhost:3000"?**

Era um **erro na configuração**! O medidor artificial estava tentando mostrar uma URL incorreta. Agora está corrigido para mostrar:

- **🎮 Painel de Controle**: http://localhost:5001 (seu próprio painel)
- **📊 API REST**: http://localhost:5001/api
- **🔌 WebSocket**: ws://localhost:5001

### 🆕 **Novidades da Versão EletroON**
- **ID do Medidor**: Alterado para `1` (padrão do sistema)
- **Estrutura de Dados**: Usa schema real do PostgreSQL (Device + Reading)
- **Sistema Trifásico**: Dados separados por fases A, B e C
- **Cálculos Automáticos**: Potência total e fator de potência calculados em tempo real
- **🔄 Integração Automática**: Envia dados para o backend como medidor real (sem configuração)

---

**⚠️ Importante**: Este é um sistema de simulação para desenvolvimento e testes. Não use em produção ou em ambientes críticos.

**🎯 Objetivo**: Fornecer um ambiente de teste completo e realista para o desenvolvimento do frontend EletroON, usando a **mesma estrutura de dados** do sistema real e **enviando dados automaticamente** para o backend como um medidor real faria.
