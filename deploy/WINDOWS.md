# Servidor da equipe no Windows

## Piloto local com acesso pelo Wi-Fi

Depois de criar o administrador do piloto, use `node live/start.cjs --piloto --retomar --rede-local`. A mesma instância atende o PC em `http://127.0.0.1:8788` e os dispositivos da sub-rede em `https://IP-CONFIGURADO:8789`. O piloto usa o banco e a sessão de `%LOCALAPPDATA%\Notare\piloto-multi` e reutiliza apenas o endereço, a sub-rede e o TLS configurados na pasta da equipe. O vínculo existente do WhatsApp é retomado quando disponível.

Sem a opção `--rede-local`, o piloto atende somente o PC. Com a opção ativa, o serviço verifica o perfil privado da conexão ao iniciar e a cada minuto. Se o endereço configurado estiver indisponível, o acesso local permanece ativo. Use o certificado público verificado nos dispositivos de teste. Mantenha o PFX e a senha no servidor.

Para iniciar ao entrar no Windows, crie em `shell:startup` um atalho específico para o piloto com os argumentos acima e a raiz do projeto como pasta de trabalho. A remoção desse atalho desativa a inicialização automática do piloto.

## Ambiente Equipe

O comando Iniciar-Equipe.cmd executa o Node com a opção --equipe. Ao iniciar pela primeira vez, cadastre uma senha exclusiva de admin no terminal. Para parar use Q. Não abra uma segunda instância se o serviço já iniciou ao entrar no Windows.

O diretório privado %LOCALAPPDATA%\Notare\equipe guarda a configuração fora do Git. Restrinja o acesso ao usuário do serviço e ao sistema. Uma instalação nova precisa de:

- rede.json com ip, network e prefix numérico. Exemplo para uma rede fictícia: `{"ip":"192.0.2.48","network":"192.0.2.0","prefix":24}`.
- servidor.pfx com chave privada e certificado TLS válido para o IP reservado, e chave.txt com a senha do PFX. Nunca distribua esses arquivos. Prefira certificados da infraestrutura interna.
- Atalho na pasta shell:startup apontando para node.exe com argumentos `live/start.cjs --equipe` e diretório de trabalho na raiz do projeto. O serviço depende da sessão, do computador ligado, da rede e do caminho do projeto. Remova o atalho para desativar o início automático.

Reserve o IP no DHCP. O serviço escuta apenas no endereço configurado, porta 8443, e filtra a sub-rede. Restrinja também o firewall ao executável, interface, endereço, perfil privado, sub-rede e porta específicos. Não encaminhe a porta no roteador. Confirme o certificado em cada estação por um canal independente com o administrador antes de confiar nele. Não ignore alertas de certificado. Em caso de troca de IP ou vencimento, atualize o certificado e a regra.

A cada início e a cada 15 minutos o serviço verifica se já existe cópia do dia na pasta backups. Mantém as últimas 14 cópias verificadas do banco. A senha, o QR e os arquivos de sessão do WhatsApp não são necessários para restaurar o SQLite. O banco inclui dados pessoais e hashes de senha. Proteja as cópias e mantenha também uma cópia externa protegida. Valide uma cópia com `node deploy/backup.cjs test-restore "caminho-do-backup.sqlite"`. A rotina não funciona enquanto o servidor estiver desligado.
