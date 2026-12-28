# Notare | Modo alternativo Cloud API

Para o modo padrão por QR Code, consulte o [guia do Notare](../README.md). Este é um piloto local de texto com um único telefone de teste autorizado. O aplicativo Business do cartório pode continuar em uso. A demonstração em index.html, com seis perfis fictícios, fica separada da caixa real.

## Preparar a conta

1. Entre em [Meus aplicativos da Meta](https://developers.facebook.com/apps/) com a conta que administrará o teste. Crie um aplicativo com o caso de uso WhatsApp. Siga o [guia oficial](https://developers.facebook.com/documentation/business-messaging/whatsapp/get-started).
2. No painel de configuração da API, selecione o número de teste fornecido pela Meta. Adicione e confirme um celular seu para receber a mensagem de teste. Envie o exemplo oferecido pelo painel. Mantenha o número institucional fora do teste.
3. Execute **npm run cloud** na pasta extraída do Notare, em Windows com Node.js 22. Mantenha o terminal aberto. O endereço privado contém uma chave de sessão. Não o encaminhe e não o use em outro dispositivo. Se recarregar a página, abra novamente o endereço completo do terminal.
4. No painel local, preencha o ID do número de teste (Phone Number ID), a versão da API mostrada no exemplo da Meta, o celular internacional autorizado e a assinatura de teste. Use o token de acesso temporário e o segredo do aplicativo. Não use o ID da conta comercial no lugar do ID do telefone. Não salve tokens na pasta do projeto, em capturas de tela ou no chat.

## Receber eventos

O endereço do serviço de recebimento é `http://127.0.0.1:3978/webhook`. A Meta precisa chegar até ele por uma URL HTTPS pública de um domínio ou encaminhador autorizado. O painel em 3977 deve permanecer local. Não publique a pasta do projeto, não habilite logs de conteúdo e não registre os parâmetros de verificação.

O arquivo Caddyfile.exemplo mostra uma opção com [Caddy](https://caddyserver.com/docs/caddyfile/directives/handle) já instalado no mesmo computador e domínio próprio apontado para ele. Exige infraestrutura de rede e certificado HTTPS válidos. O pacote não altera o roteador, o firewall ou o DNS. Para um serviço de encaminhamento, confirme que caminho, parâmetros, corpo bruto e cabeçalho X-Hub-Signature-256 chegam intactos ao servidor.

1. Nas configurações do WhatsApp na Meta, indique a URL pública terminada em `/webhook` e o token de verificação que o Notare gera localmente. Este token é diferente do token de acesso da API. Confirme a verificação e a assinatura do campo **messages** na conta de teste.
2. Pelo celular autorizado, responda à conversa com um texto fictício. Na caixa local deve aparecer **Na fila**. Se não aparecer, confira o ID do telefone e o celular exato informado pela Meta, incluindo país e DDD.
3. Assuma o atendimento. Escreva uma resposta, confira a assinatura e confirme. Confira o recebimento no celular. O aceite pela API não garante a entrega. Se faltar confirmação, confira o celular antes de liberar outro envio. Não há repetição automática.
4. Encerre o servidor com Ctrl+C, feche a aba e desative o encaminhamento ao concluir. No próximo teste, atualize o token de verificação da sessão no painel da Meta. Quando o token temporário expirar, gere outro no painel.

## Limites

Testar somente com participantes informados e textos fictícios. A caixa mantém até 150 mensagens em memória, sem banco de dados, anexos, bot ou distribuição multiusuário real. O perfil e a assinatura são definidos pelo operador do teste. A demonstração principal não lê o canal real. A entrada em produção requer contas autenticadas, guarda e acesso controlados, aviso institucional aprovado e infraestrutura com suporte de segurança.
