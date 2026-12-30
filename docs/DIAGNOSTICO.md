# Diagnóstico local do Notare

Execute na raiz do projeto com o serviço parado e pastas locais confiáveis. Evite unidades mapeadas, montagens remotas e atalhos. O programa rejeita caminhos UNC explícitos. Não segue a configuração do ambiente automaticamente.

```powershell
node live/diagnostico.cjs "$env:LOCALAPPDATA\Notare\piloto-multi"
node live/diagnostico.cjs "$env:LOCALAPPDATA\Notare\equipe"
node live/diagnostico.cjs "C:\Dados\Notare" "D:\Copias\Notare"
```

Escolha apenas o comando da instalação desejada. O primeiro argumento é a pasta que contém notare.sqlite. O segundo substitui a subpasta backups. O processo não inicia servidor, não abre sessão WhatsApp, não escreve arquivos e não altera a fila manual.

## Integração

A saída padrão contém uma linha JSON com `checks`, lista de objetos com `codigo`, `nivel` e `mensagem` fixa em português. O código de saída é o maior nível encontrado. Zero indica que as verificações limitadas passaram, 1 pede revisão e 2 indica bloqueio de execução, runtime ou banco. Nunca autorize conexão ou envio automático com base nesse resultado. Rode os testes com `node --test tests/diagnostico.cjs`.

- **NODE** verifica a versão mínima do projeto e disponibilidade do módulo embutido. Em Node 22.12 o SQLite pode exigir sinalizador. Prefira 22.13 ou superior.
- **BANCO e DIARIO** verificam assinatura, alinhamento e presença de diário por leitura direta. Mesmo abrir SQLite em leitura pode criar arquivos auxiliares em modo WAL. Não há validação de esquema, integridade interna ou permissões de escrita. Preserve banco e diários juntos. Uma interrupção pode deixar transações apenas no WAL.
- **ESPACO** alerta abaixo de 1 GiB ou do dobro do volume do banco e diários, o que for maior. É uma margem operacional sugerida. Confira separadamente o espaço no destino externo.
- **BACKUP** lê por inteiro a cópia de maior nome no padrão de deploy/backup.cjs, confere cabeçalho, arquivo .sha256 e data de modificação dentro das últimas 36 horas. Recopiar um arquivo pode mascarar a idade. O hash não prova origem nem vínculo com esta conta. Confira o agendamento, mantenha cópia protegida em outro dispositivo e ensaie a restauração em pasta isolada sem conectar WhatsApp.

## Riscos por prioridade

1. **Crítico.** Em live/server.cjs, chats.phone é único globalmente e mensagens usam direção e identificador externo. A consulta por telefone e a atualização de recibos não distinguem contas. Parear outro número na mesma pasta pode misturar históricos e permitir respostas pela identidade errada. Use uma pasta exclusiva por conta. O integrador deve persistir a identidade verificada fora de session, validar antes de sincronizar ou enviar e bloquear divergências. Exija confirmação administrativa para vincular bases antigas. Se compartilhar banco, inclua a conta em consultas, índices, recibos, arquivos e filas. Preserve a atribuição manual.
2. **Alto.** Em live/channel.cjs, erase remove session, inclusive archive-media.key. A cópia SQLite não inclui essa chave. Referências cifradas antigas podem ficar inutilizáveis após logout ou restauração. Defina a política de retenção antes de desconectar. Se a recuperação for necessária, separe a chave por conta das credenciais descartáveis e teste a recuperação protegida. Nunca copie a sessão para reativar acesso.
3. **Alto.** O agendamento em live/start.cjs depende do modo equipe. Verifique a rotina externa no piloto. Uma cópia no mesmo disco não protege contra perda do dispositivo.

A orientação CONTA é permanente. O diagnóstico não lê credenciais nem identifica o número pareado.

Notare · Henrique (@PoxaRicky) · MIT.