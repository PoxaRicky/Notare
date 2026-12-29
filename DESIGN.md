# DESIGN.md — Sistema Visual do Notare

**Autor:** Henrique (`@PoxaRicky`) · **Licença:** MIT · **Projeto:** Notare (sistema aberto de atendimento e gestão via WhatsApp para tabelionatos de notas e cartórios)

## 1. Ficha do Produto
- **O que é:** sistema aberto, local e multiusuário de atendimento, triagem e gestão operacional via WhatsApp para tabelionatos de notas e cartórios.
- **Para quem é:** escreventes, auxiliares, equipe de triagem e administração de tabelionatos de notas e cartórios (com suporte opcional a módulos como Protesto).
- **O que entrega em 5 segundos:** painel inicial vivo (*Início / Radar do Tabelionato*) mostrando quem precisa de atenção agora, fila por setor com posse explícita, acervo pesquisável com envio direto e ranking institucional da equipe com fotos de perfil.
- **Ação principal:** priorizar e responder atendimentos com rastreabilidade (texto, anexos e áudio), encaminhando entre setores com aceite explícito.
- **Prova real:** protocolo automático imutável por ciclo (`NT-00000001`), assinatura histórica em negrito por função, auditoria persistida em SQLite WAL e backup verificável com restauração testada.

## 2. Mundo Visual
- **Material:** papel mineral claro (`#ffffff`) apoiado sobre superfície neutra de neblina (`#eef0f4`) no modo claro; grafite profundo (`#111317` / `#202328`) no modo escuro (`html.night`).
- **Luz:** regra limpa **"borda 1px OU sombra"** — cartões internos separados por borda hairline (`1px solid var(--line)`) sem empilhar sombras pesadas.
- **Cores de ação:** tinta neutra de alto contraste (`#111318` claro / `#f0f2f6` escuro) na navegação e ações primárias; verde-petróleo institucional (`#126655` claro / `#78dfc2` escuro) nos destaques de desempenho, selo `Você` e 1º lugar do pódio; ouro discreto (`#d4a23a`) exclusivamente na coroa do 1º colocado; âmbar (`#b45309`) para alertas de espera.
- **Tipografia:** `Plus Jakarta Sans` para leitura e interface; `IBM Plex Mono` (`tabular-nums`) para telefones, protocolos, horários, contadores e classificações.
- **Iconografia:** conjunto unificado de ícones SVG inline (`18px`, `stroke="currentColor"`, `stroke-width="1.8"`, `fill="none"`), sem mistura de emojis do sistema.

## 3. Tokens Semânticos
| Papel | Modo Claro | Modo Escuro (`html.night`) |
|---|---|---|
| Fundo da aplicação (`--fog`) | `#eef0f4` | `#111317` |
| Cartões e modais (`--paper`) | `#ffffff` | `#202328` |
| Superfícies suaves (`--soft`) | `#f5f6f8` | `#2a2e35` |
| Bordas (`--line`) | `#e6e8ee` | `#383d46` |
| Texto principal (`--ink`) | `#111318` | `#f5f6f8` |
| Texto secundário (`--muted`) | `#606775` | `#b6bdc8` |
| Destaque institucional | `#126655` | `#78dfc2` |
| Saída do atendente | `#daf4e9` | `#1c3c32` |
| Mensagem automática | `#eef1f6` | `#262b33` |
| Nota interna (sigilosa) | `#fff3cd` | `#3b3120` |

## 4. Moldura e Navegação Enxuta
- **Barra lateral fixa (`205px` no desktop):** marca (`N · Notare`), status do WhatsApp, atalho de busca rápida (`Ctrl+K`), **navegação enxuta** (**Início**, **Atendimento** com contador de pendências, **Ranking**, **Usuário**, **Equipe**, e para admin **Configurações** e **Auditoria**) e cartão do usuário no rodapé com foto de perfil, **Alertas**, **Tema claro/escuro** e **Sair**.
- **Moldura de página:** sobrelinha em caixa alta discreta (`eyebrow`), título forte com tracking fechado, linha divisória inferior e ações contextuais à direita.

## 5. Estrutura Dominante por Tela (Miolo)
- **Início (Dashboard):** tela inicial ao entrar — faixa de pulso clicável (Aguardando resposta, Na fila livre, Meus atendimentos, Satisfação/Finalizados) + 2 colunas assimétricas com *Precisa de atenção agora* (priorizada por aceite pendente, espera e fila) à esquerda e *Top 3 do Ranking* + *Panorama por setor* à direita.
- **Atendimento:** layout mestre-detalhe com fila filtrável, histórico completo, compositor de texto/anexo/áudio, edição/exclusão inclusive de mensagens automáticas, transferência com aceite e modal **Acervo do WhatsApp** (busca, recuperação de mídia e envio direto).
- **Ranking:** pódio institucional `2 — 1 — 3` (1º verde-petróleo/ouro, 2º ardósia/prata, 3º bronze mineral) com fotos de perfil sincronizadas, abas de ordenação (`Avaliação` | `Finalizados` | `Horas online`), classificação acoplada abaixo e exportação CSV/PDF — dimensionado para 100% de zoom em 1366×660.
- **Usuário:** tela própria para cada funcionário atualizar nome completo, função no tabelionato (com prévia ao vivo da assinatura), senha e foto de perfil sincronizada instantaneamente no Ranking, Início, Equipe e barra lateral.

## 6. Construção, Acessibilidade e Validação
- Contraste legível em claro e escuro; foco visível (`:focus-visible`); `prefers-reduced-motion: reduce`; `@media print` limpo.
- Alvos de toque mínimos `44px × 44px` no mobile (`≤730px`) e `font-size: 16px` em campos de entrada.
- Zero overflow horizontal de `320px/360px/390px` até `1440px+`; `flex-shrink: 0` obrigatório em itens de colunas roláveis.
- Validação contínua com testes automatizados (`npm test` e `npm run test:ui`) e verificação visual real nos modos claro, escuro e móvel.
