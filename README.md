# Studio Effe · Bauru

Site institucional, agenda, área do cliente, painel de gestão e aplicativo instalável. O projeto usa React, Vite e funções Node.js da Vercel.

## Rodar localmente

Use Node.js 24.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

Vite atende as mesmas funções de `api/` no desenvolvimento e na prévia de produção. As rotas principais são `/`, `/agendar`, `/conta`, `/cadastro`, `/meus-agendamentos` e `/admin`.

## Publicar na Vercel

Importe o repositório indicando a raiz do projeto e o preset **Vite**. O arquivo `vercel.json` configura o roteamento das páginas e os cabeçalhos. O comando de build é `npm run build` e o diretório de saída é `dist`. As funções permanecem em `api/` e são necessárias para confirmar horários e entrar como equipe. A instalação do PWA depende de HTTPS ou localhost e do suporte do navegador.

## Dados e escopo do protótipo

- `data/studio.json` contém o catálogo, a equipe, as regras iniciais e os dados de contato enviados. O endereço, o telefone e o Instagram vieram dos materiais do Studio Effe.
- Serviços, preços, durações, especialidades, equipe, formas de pagamento e regras comerciais são demonstrações. A captura comercial exibia 08:00–18:30, sem listar a semana inteira. O calendário de demonstração assume segunda a sábado, com horários individuais editáveis. As fotografias são geradas e ilustrativas. O símbolo digital foi criado a partir da referência enviada da marca.
- Reservas, contas e edições ficam no armazenamento do navegador. Uma sessão do cliente vincula reservas feitas durante o login. É possível consultar reservas de visitante pelo código e telefone no navegador original. Senhas de clientes têm derivação PBKDF2 com sal individual. A recuperação por e-mail depende de um serviço de envio.
- A validação usa o mesmo cálculo no navegador e em uma função sem estado. Ela considera duração cumulativa, horário em Bauru, expediente, intervalos, bloqueios, antecedência, horizonte e conflito de profissional. A função valida o estado demonstrativo que recebe. A agenda entre navegadores e a validação contra dados compartilhados exigem armazenamento central. Alterações locais são revalidadas no momento de gravar uma reserva.
- Para reproduzir o caso do ZIP, selecione um horário, mude o fuso e confirme que o horário precisa ser escolhido novamente. Depois selecione um horário, use **Simular horário ocupado** e tente confirmar. O fluxo mantém os outros dados e pede um novo horário. A equipe pode apagar esse bloqueio em **Horários e bloqueios**.
- O aplicativo usa as mesmas rotas e mostra instruções manuais quando o navegador não fornece o instalador nativo. Sem conexão, uma página informa como retomar. Dados de agenda, conta e funções ficam fora do cache do service worker.

## Acesso da equipe

| Perfil | E-mail | Senha de demonstração |
| --- | --- | --- |
| Gestão | `gestao@studioeffe.demo` | `EffeDemo2026!` |
| Recepção | `recepcao@studioeffe.demo` | `RecepcaoDemo2026!` |

Abaixo de 830 px, o painel de demonstração abre diretamente como gestão. A largura da tela só controla a apresentação. Com credenciais privadas, o login é obrigatório em todas as telas.

Os acessos acima são públicos para demonstração. O backend verifica credenciais da equipe e emite um cookie de sessão separado das contas locais de clientes. A gestão pode editar regras, bloqueios, catálogo e permissões demonstrativas. A recepção trabalha na agenda e nos perfis de clientes e visualiza o catálogo. A gestão pode liberar a edição de catálogo para a recepção neste navegador.

Para usar credenciais privadas da equipe na Vercel, configure `EFFE_TEAM_SECRET` com pelo menos 32 caracteres aleatórios e `EFFE_TEAM_PASSWORD`. É possível configurar `EFFE_TEAM_EMAIL`, `EFFE_STAFF_EMAIL` e `EFFE_STAFF_PASSWORD` para os dois perfis. A operação com dados de clientes reais exige autenticação e armazenamento central próprios.
