# WebSocket Room Server

Sistema de WebSocket robusto e pronto para produção com suporte a salas, gerenciamento de usuários e reconexão automática.

## Características

- **Servidor WebSocket completo** com gerenciamento de múltiplas conexões simultâneas
- **Sistema de salas** com isolamento total entre elas
- **Broadcast segmentado** por sala
- **Reconexão automática** com backoff exponencial
- **Reentrada automática** em salas após reconexão
- **Heartbeat/Ping-Pong** para detecção de conexões inativas
- **Gerenciamento de memória** eficiente
- **Tratamento robusto de erros**
- **Arquitetura modular** e escalável

## Estrutura do Projeto

```
.
├── server.js              # Servidor WebSocket principal
├── client.js              # Cliente com reconexão automática
├── connectionManager.js   # Gerenciamento de conexões
├── roomManager.js         # Gerenciamento de salas
├── eventHandler.js        # Manipulação de eventos
├── utils.js               # Utilitários
├── package.json           # Dependências
└── README.md              # Documentação
```

## Instalação

```bash
npm install
```

## Uso

### Iniciar o Servidor

```bash
npm start
```

O servidor será iniciado na porta 8080 (configurável via variável de ambiente `PORT`).

### Executar Cliente de Teste

```bash
npm run client
```

## API de Eventos

### Cliente → Servidor

#### `join_room`
Entrar em uma sala.

```json
{
  "type": "join_room",
  "data": {
    "roomId": "room1",
    "username": "User123"
  }
}
```

#### `leave_room`
Sair de uma sala.

```json
{
  "type": "leave_room",
  "data": {
    "roomId": "room1"
  }
}
```

#### `message`
Enviar mensagem para uma sala.

```json
{
  "type": "message",
  "data": {
    "roomId": "room1",
    "message": "Hello everyone!"
  }
}
```

#### `get_rooms`
Obter lista de salas do cliente.

```json
{
  "type": "get_rooms",
  "data": {}
}
```

#### `get_members`
Obter membros de uma sala.

```json
{
  "type": "get_members",
  "data": {
    "roomId": "room1"
  }
}
```

### Servidor → Cliente

#### `connected`
Confirmação de conexão com ID do cliente.

```json
{
  "type": "connected",
  "data": {
    "clientId": "uuid-v4"
  }
}
```

#### `user_joined`
Notificação de novo usuário na sala.

```json
{
  "type": "user_joined",
  "data": {
    "clientId": "uuid-v4",
    "username": "User123",
    "roomId": "room1",
    "memberCount": 5
  }
}
```

#### `user_left`
Notificação de usuário saindo da sala.

```json
{
  "type": "user_left",
  "data": {
    "clientId": "uuid-v4",
    "username": "User123",
    "roomId": "room1",
    "memberCount": 4
  }
}
```

#### `message`
Mensagem de outro usuário na sala.

```json
{
  "type": "message",
  "data": {
    "clientId": "uuid-v4",
    "username": "User123",
    "roomId": "room1",
    "message": "Hello!",
    "timestamp": 1640000000000
  }
}
```

#### Respostas
Todas as requisições retornam uma resposta com sufixo `_response`:

```json
{
  "type": "join_room_response",
  "data": {
    "success": true,
    "roomId": "room1",
    "clientId": "uuid-v4",
    "memberCount": 5
  }
}
```

## Uso Programático

### Servidor

```javascript
import { WebSocketRoomServer } from './server.js';

const server = new WebSocketRoomServer(8080);
server.start();
```

### Cliente

```javascript
import { WebSocketClient } from './client.js';

const client = new WebSocketClient('ws://localhost:8080', {
  username: 'MyUser',
  autoReconnect: true,
  maxReconnectAttempts: 10,
  baseDelay: 1000,
  maxDelay: 30000
});

client.on('message', (data) => {
  console.log(`${data.username}: ${data.message}`);
});

await client.connect();
await client.joinRoom('room1');
client.sendMessage('room1', 'Hello!');
```

## Reconexão Automática

O cliente implementa reconexão automática com:

- **Backoff exponencial** com jitter
- **Reentrada automática** em todas as salas após reconexão
- **Configurável** através de opções
- **Tentativas limitadas** ou ilimitadas

### Algoritmo de Backoff

```
delay = min(baseDelay * 2^attempt, maxDelay) + random(0, 0.3 * delay)
```

Exemplo com `baseDelay=1000ms` e `maxDelay=30000ms`:
- Tentativa 1: ~1s
- Tentativa 2: ~2s
- Tentativa 3: ~4s
- Tentativa 4: ~8s
- Tentativa 5: ~16s
- Tentativa 6+: ~30s

## Gerenciamento de Salas

- Salas são criadas automaticamente ao primeiro membro entrar
- Salas vazias são removidas automaticamente
- Isolamento total entre salas
- Broadcast apenas para membros da mesma sala
- Suporte a múltiplas salas por cliente

## Heartbeat

O servidor implementa heartbeat/ping-pong:

- Ping enviado a cada 30 segundos
- Conexões que não respondem são terminadas
- Cliente envia ping a cada 25 segundos

## Tratamento de Erros

- Erros de parsing de mensagens
- Validação de dados de entrada
- Tratamento de desconexões inesperadas
- Limpeza automática de recursos
- Logs detalhados de erros

## Performance

- Estruturas de dados eficientes (Map, Set)
- Sem vazamento de memória
- Suporte a milhares de conexões simultâneas
- Broadcast otimizado por sala
- Limpeza automática de recursos

## Produção

### Variáveis de Ambiente

```bash
PORT=8080
```

### Graceful Shutdown

O servidor implementa desligamento gracioso:

```bash
# SIGINT (Ctrl+C) ou SIGTERM
```

- Fecha novas conexões
- Notifica clientes conectados
- Aguarda 5 segundos para finalização
- Força fechamento se necessário

## Segurança

- Validação de todas as mensagens recebidas
- Tratamento de erros sem expor informações sensíveis
- Isolamento entre salas
- Limpeza de conexões inativas

## Extensibilidade

A arquitetura modular permite fácil extensão:

- Adicionar novos tipos de eventos em `eventHandler.js`
- Adicionar metadados customizados em salas e conexões
- Implementar autenticação
- Adicionar persistência de mensagens
- Integrar com banco de dados

## Requisitos

- Node.js >= 14.0.0
- npm ou yarn

## Licença

MIT
