# Infraestrutura, deploy e backup do Notare

Guia de referência para colocar `live/server.cjs` em produção com segurança, HTTPS/TLS, reinício automático, rotação de logs sem dados sensíveis e backup diário consistente do SQLite (`node:sqlite`).

> **Importante:** os arquivos em `deploy/` são **exemplos de referência**. Não armazene `.env`, senhas reais, sessões do WhatsApp ou backups dentro do repositório Git.

## 1. Arquitetura recomendada

O servidor `live/server.cjs` escuta exclusivamente em loopback (`127.0.0.1:8787`) e utiliza:

- **Runtime:** Node.js **22.23+** com módulo nativo `node:sqlite` (WAL habilitado via `PRAGMA journal_mode=WAL`).
- **Dados fora do repositório:** `$NOTARE_HOME/notare.sqlite` (banco) e `$NOTARE_HOME/session/` (credenciais da sessão WhatsApp), com permissão `0700`.
- **Validação estrita de origem:** quando `NOTARE_ORIGIN` está definido, deve ser uma origem `https://` sem barra final; o servidor valida `Host`, `Origin`, `Sec-Fetch-Site` e marca o cookie de sessão como `HttpOnly; SameSite=Strict; Secure`.

Escolha uma das duas topologias previstas no roteiro:

1. **VPS dedicada com HTTPS público (Caddy + TLS automático):**
   - Caddy termina TLS em `:443`, aplica cabeçalhos de segurança e encaminha para `127.0.0.1:8787` com `flush_interval -1` (necessário para SSE em `/api/events`).
   - Recomendado restringir acesso por firewall/VPN quando possível.
2. **Servidor interno na rede local do tabelionato + VPN:**
   - O servidor roda na rede interna sem exposição direta à internet.
   - Acesso externo somente via VPN (WireGuard/Tailscale/OpenVPN da rede do cartório), usando Caddy com `tls internal` (ou CA interna) para manter `NOTARE_ORIGIN=https://...` e cookies `Secure`.

## 2. Arquivos incluídos em `deploy/`

| Arquivo | Finalidade |
| --- | --- |
| `deploy/notare.env.example` | Modelo de variáveis de ambiente (copiar para `/etc/notare/notare.env`, fora do Git) |
| `deploy/notare.service` | Unidade `systemd` endurecida para `node live/server.cjs` em `127.0.0.1:8787` |
| `deploy/Caddyfile.example` | Proxy reverso Caddy com HTTPS, SSE sem buffer e log sem dados sensíveis |
| `deploy/backup.cjs` | Ferramenta Node.js (`node:sqlite`) de backup consistente, rotação, verificação e restauração |
| `deploy/notare-backup.service` | Unidade `systemd` (`oneshot`) executada pelo timer diário |
| `deploy/notare-backup.timer` | Timer `systemd` diário (03:00 com `Persistent=true`) |
| `deploy/journald-notare.conf.example` | Política de rotação e retenção do `systemd-journald` |

## 3. Variáveis de ambiente

Copie `deploy/notare.env.example` para `/etc/notare/notare.env` (fora do repositório):

```bash
sudo install -d -m 0750 -o root -g notare /etc/notare
sudo cp /opt/notare/deploy/notare.env.example /etc/notare/notare.env
sudo chown root:notare /etc/notare/notare.env
sudo chmod 0640 /etc/notare/notare.env
```

Variáveis obrigatórias e opcionais:

- `NOTARE_HOME` (obrigatória em produção): caminho absoluto **fora do repositório Git** (ex.: `/var/lib/notare`).
- `NOTARE_ORIGIN` (obrigatória atrás de HTTPS): origem pública exata, ex.: `https://atendimento.exemplo.org.br`.
- `NOTARE_ADMIN_PASSWORD` (apenas no primeiro boot): senha inicial do usuário `admin` (8 a 256 caracteres). Assim que o primeiro usuário for criado no banco, **remova ou comente** essa variável de `/etc/notare/notare.env` e reinicie o serviço.
- `NOTARE_BACKUP_DIR` (opcional): diretório de destino dos backups (ex.: `/var/backups/notare`, sempre fora do Git). Padrão: `$NOTARE_HOME/backups`.
- `NOTARE_BACKUP_KEEP` (opcional): quantidade de backups retidos na rotação (inteiro entre 1 e 3650; padrão: `14`).

## 4. Implantação em Linux com `systemd` e Caddy

> Execute os comandos abaixo apenas no servidor de destino (não execute em máquinas de desenvolvimento com dados fictícios).

### 4.1. Usuário dedicado, diretórios e código

```bash
sudo useradd --system --home-dir /var/lib/notare --shell /usr/sbin/nologin notare
sudo install -d -m 0700 -o notare -g notare /var/lib/notare
sudo install -d -m 0700 -o notare -g notare /var/backups/notare

# Clone ou atualize o código em /opt/notare (somente leitura para o serviço)
cd /opt/notare
npm ci --ignore-scripts --omit=dev
```

Confirme a versão do Node.js (`>= 22.23`):

```bash
node -v
```

### 4.2. Instalar e habilitar os serviços `systemd`

```bash
sudo cp /opt/notare/deploy/notare.service /etc/systemd/system/notare.service
sudo cp /opt/notare/deploy/notare-backup.service /etc/systemd/system/notare-backup.service
sudo cp /opt/notare/deploy/notare-backup.timer /etc/systemd/system/notare-backup.timer
sudo install -d /etc/systemd/journald.conf.d
sudo cp /opt/notare/deploy/journald-notare.conf.example /etc/systemd/journald.conf.d/notare.conf

sudo systemctl daemon-reload
sudo systemctl restart systemd-journald
sudo systemctl enable --now notare.service
sudo systemctl enable --now notare-backup.timer
```

Verificações de saúde:

```bash
systemctl status notare.service
systemctl list-timers notare-backup.timer
journalctl -u notare.service -n 30 --no-pager
```

Após o primeiro boot com `NOTARE_ADMIN_PASSWORD`:

1. Acesse a interface HTTPS e faça login com `admin`.
2. Edite `/etc/notare/notare.env`, remova a linha `NOTARE_ADMIN_PASSWORD` e rode `sudo systemctl restart notare.service`.

### 4.3. Configurar Caddy com HTTPS

```bash
sudo cp /opt/notare/deploy/Caddyfile.example /etc/caddy/Caddyfile
# Edite o dominio para coincidir com NOTARE_ORIGIN
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl enable --now caddy
```

Observações de rede:

- Libere apenas `80/tcp` e `443/tcp` no firewall do servidor (ou restrinja à interface VPN).
- **Nunca** exponha a porta `8787` externamente; `live/server.cjs` já vincula somente em `127.0.0.1:8787`.

## 5. Logs sem conteúdo sensível

- `live/server.cjs` não imprime mensagens de clientes, CPFs, telefones, senhas ou cookies em `stdout`/`stderr`.
- `live/channel.cjs` configura o logger do Baileys em `level: 'silent'`.
- `deploy/Caddyfile.example` rotaciona os logs de acesso (`10 MB`, `14` arquivos, `14` dias) e remove `Cookie`, `Authorization`, `Set-Cookie` e parâmetros de query string (`?q=...`, que podem conter nomes, telefones ou CPFs buscados no painel).
- `deploy/journald-notare.conf.example` limita retenção e espaço em disco do `journald`.

## 6. Backup diário consistente, rotação e restauração

O banco opera em modo WAL (`PRAGMA journal_mode=WAL`). **Não copie `notare.sqlite` com `cp` enquanto o servidor estiver ativo**, pois isso pode gerar cópia inconsistente.

`deploy/backup.cjs` usa a API online de backup do `node:sqlite` (`backup()`, com fallback para `VACUUM INTO`), grava em arquivo temporário com permissão `0600`, valida `PRAGMA integrity_check` e a presença de todas as tabelas do Notare, gera o checksum `.sha256`, promove o arquivo de forma atômica e executa a rotação mantendo os `NOTARE_BACKUP_KEEP` backups mais recentes.

### 6.1. Comandos disponíveis

```bash
# Executar backup manual (usa NOTARE_HOME, NOTARE_BACKUP_DIR e NOTARE_BACKUP_KEEP)
node /opt/notare/deploy/backup.cjs backup

# Ou informando caminhos explicitamente
node /opt/notare/deploy/backup.cjs backup --home /var/lib/notare --dir /var/backups/notare --keep 14

# Listar backups disponiveis (mais recente primeiro)
node /opt/notare/deploy/backup.cjs list --dir /var/backups/notare

# Verificar integridade SQLite + checksum SHA-256 + esquema de um backup
node /opt/notare/deploy/backup.cjs verify /var/backups/notare/notare-YYYYMMDDTHHMMSSZ-xxxx.sqlite

# Testar restauracao em diretorio temporario (nao altera producao)
node /opt/notare/deploy/backup.cjs test-restore /var/backups/notare/notare-YYYYMMDDTHHMMSSZ-xxxx.sqlite
```

### 6.2. Procedimento de restauração em produção

1. Valide o backup e faça um ensaio em diretório temporário:
   ```bash
   node /opt/notare/deploy/backup.cjs test-restore /var/backups/notare/notare-YYYYMMDDTHHMMSSZ-xxxx.sqlite
   ```
2. Pare o servidor antes de substituir o banco ativo:
   ```bash
   sudo systemctl stop notare.service
   ```
3. (Recomendado) Faça uma cópia de segurança do estado atual antes de sobrescrever.
4. Execute a restauração com o usuário `notare`:
   ```bash
   sudo -u notare node /opt/notare/deploy/backup.cjs restore \
     /var/backups/notare/notare-YYYYMMDDTHHMMSSZ-xxxx.sqlite \
     --to /var/lib/notare \
     --force
   ```
   A opção `--force` remove arquivos residuais `notare.sqlite-wal` e `notare.sqlite-shm` antigos antes da troca atômica e revalida o banco restaurado.
5. Inicie novamente o servidor e valide o login e o histórico:
   ```bash
   sudo systemctl start notare.service
   systemctl status notare.service
   ```

> **Nota sobre a sessão do WhatsApp:** o backup cobre `notare.sqlite` (usuários, conversas, mensagens, mídias, registros, atalhos, auditoria e configurações). A pasta `$NOTARE_HOME/session/` contém chaves efêmeras do aparelho vinculado; em uma recuperação de desastre em outro servidor, basta iniciar o serviço restaurado e reconectar o aparelho pelo QR Code no painel administrativo.

> **Cópia externa (off-site):** recomenda-se sincronizar `/var/backups/notare` de forma criptografada para um segundo local (outro servidor ou armazenamento institucional do cartório) para proteção contra perda física do disco.

## 7. Alternativa em servidor Windows interno

Caso o tabelionato opte por rodar `live/server.cjs` em uma máquina Windows dedicada na rede local:

- Defina `NOTARE_HOME`, `NOTARE_ORIGIN` (atrás de Caddy para Windows com TLS) e `NOTARE_BACKUP_DIR` em variáveis de ambiente do serviço (fora do repositório).
- Use **NSSM** (Non-Sucking Service Manager) para registrar `node.exe C:\caminho\Notare\live\server.cjs` como serviço com reinício automático.
- Agende `node.exe C:\caminho\Notare\deploy\backup.cjs backup` diariamente no **Agendador de Tarefas do Windows**.

## 8. Testes automatizados de backup e CI

- Execute localmente a suíte de backup e restauração em banco temporário:
  ```bash
  node --test tests/backup.cjs
  ```
- O workflow `.github/workflows/ci.yml` executa `npm ci --ignore-scripts`, `npm test` e `node --test tests/backup.cjs` automaticamente em todo `push` e `pull_request`.
