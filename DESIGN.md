# DESIGN.md — Sistema Visual do Notare

**Autor:** Henrique (`@PoxaRicky`) · **Projeto:** Notare (Tabelionato de Notas e Protesto de Casa Nova – BA)

## 1. Ficha do Produto
- **O que é:** sistema local multiusuário de atendimento, triagem e controle operacional via WhatsApp para cartório de Notas e Protesto.
- **Para quem é:** escreventes, auxiliares de Notas e Protesto, equipe de triagem e administração da serventia.
- **O que entrega em 5 segundos:** fila priorizada por setor com posse explícita, histórico unificado com acervo pesquisável, assinatura nominal obrigatória por função e acompanhamento operacional sem ruído.
- **Ação principal:** assumir e responder atendimentos com rastreabilidade (texto, anexos e áudio), encaminhando entre setores com aceite explícito.
- **Prova real:** protocolo automático imutável por ciclo (`NT-00000001`), auditoria persistida em SQLite WAL e backup verificável com restauração testada.

## 2. Mundo Visual
- **Material:** papel mineral claro (`#ffffff`) apoiado sobre superfície neutra de neblina (`#eef0f4`) no modo claro; grafite profundo (`#111317` / `#202328`) no modo escuro (`html.night`).
- **Luz:** separação limpa por borda hairline (`1px solid var(--line)`) com elevação discreta (`--shadow`) nos painéis principais.
- **Cor primária de ação:** tinta neutra de alto contraste (`#111318` claro / `#f0f2f6` escuro) no painel de atendimento; verde-petróleo institucional (`#126655` claro / `#78dfc2` escuro) nas ferramentas operacionais; terracota comemorativo (`#d4541c`) exclusivo da tela de Ranking/Pódio.
- **Tipografia:** `Plus Jakarta Sans` para interface e leitura de conversas; `IBM Plex Mono` (`tabular-nums`) para telefones, protocolos, horários, contadores e posições numéricas.

## 3. Tokens Semânticos
| Papel | Modo Claro | Modo Escuro (`html.night`) |
|---|---|---|
| Fundo da aplicação (`--fog`) | `#eef0f4` | `#111317` |
| Cartões e modais (`--paper`) | `#ffffff` | `#202328` |
| Superfícies suaves (`--soft`) | `#f5f6f8` | `#2a2e35` |
| Bordas (`--line`) | `#e6e8ee` | `#383d46` |
| Texto principal (`--ink`) | `#111318` | `#f5f6f8` |
| Texto secundário (`--muted`) | `#606775` | `#b6bdc8` |
| Saída do atendente | `#daf4e9` | `#1c3c32` |
| Mensagem automática | `#eef1f6` | `#262b33` |
| Nota interna (sigilosa) | `#fff3cd` | `#3b3120` |

## 4. Moldura e Navegação
- **Desktop (`>1050px`):** barra lateral fixa (`205px`) com marca (`N · Notare`), indicador de conexão WhatsApp, 11 módulos em lista vertical compacta (sem rolagem vertical em 1366×768) e cartão do usuário no rodapé com **Alertas**, **Tema claro/escuro (🌙/☀️)** e **Sair**.
- **Telas secundárias:** cabeçalho padronizado (`.page-head` / `<header>`) com título à esquerda, ação principal à direita e linha divisória inferior.
- **Atalho global:** `Ctrl + K` abre busca rápida para saltar diretamente para conversas, protocolos ou módulos.

## 5. Estrutura Dominante por Tela (Miolo)
- **Atendimento:** layout mestre-detalhe (fila filtrável + conversa ativa com compositor de texto, anexo, gravação de áudio, notas internas e atalhos `/`).
- **Acervo do WhatsApp (👁️):** modal amplo de duas colunas com lista de contatos pesquisável (sem sobreposição, sem overflow horizontal), mensagens abertas nas mais recentes, destaque de busca e envio direto integrado.
- **Pedidos:** quadro Kanban em 4 colunas por situação (`Recebido`, `Em andamento`, `Aguardando`, `Concluído`).
- **Agenda / DAJE / Protesto:** agrupamento cronológico por data/prazo com edição inline de status.
- **Ranking:** palco visual compacto dimensionado para 100% de zoom em 1366×768 com pódio `2 — 1 — 3`, lista classificada imediatamente acoplada abaixo, selo **Você**, paginação e exportação CSV/PDF.
- **Relatórios:** indicadores operacionais (TME, TMA, SLA configurável), tabelas por setor/produtividade, ranking resumido e exportação CSV/impressão.

## 6. Regras de Construção e Acessibilidade
- Contraste legível em claro e escuro; foco visível (`:focus-visible`) em todos os controles interativos.
- Alvos de toque mínimos de `44px × 44px` no mobile (`≤730px`) e `font-size: 16px` em inputs para evitar zoom acidental no iOS/Android.
- Responsividade sem overflow horizontal a partir de `320px / 360px / 390px` até `1440px+`.
- Suporte integral a `@media (prefers-reduced-motion: reduce)` e `@media print`.
- Todos os contêineres `flex-direction: column` roláveis exigem `min-height: 0` no contêiner e `flex-shrink: 0` nos itens para eliminar sobreposição.

## 7. Validação Contínua
- Suíte automatizada com `npm test` e `npm run test:ui` cobrindo API, canal, acervo, backup/restauração, fluxos desktop e móvel (`320×568`, `360×640`, `390×800`, `1366×768`).
- Verificação visual em navegador real em modo claro e escuro antes de cada publicação.
