(function () {
  "use strict";

  window.PortalApp = window.PortalApp || {};

  // Catálogo estático do Curso de Graduação em Zootecnia — UFRRJ (Campus Seropédica)
  // Fontes:
  // - EstrReqEquival_Zoot-UFRRJ-2023.pdf (códigos, períodos 1º–10º, pré-requisitos, optativas e extensões AEIZ)
  // - UFRRJ_zoot-ppc-2023.pdf (Tabela 1, págs. 10–11, para carga horária exata das obrigatórias)
  // - Ementas_das_Disciplinas.pdf (relatório SIGAA 2026.2 para códigos vigentes e optativas extras ofertadas)
  const RAW_SUBJECTS = [
    // ============================
    // OBRIGATÓRIAS — 1º PERÍODO (330h)
    // ============================
    { code: "IB802", name: "Anatomia Comparada dos Animais Domésticos I", workloadHours: 60, category: "Obrigatória", period: 1, prerequisites: "" },
    { code: "IB511", name: "Bases Teóricas da Biologia Celular", workloadHours: 30, category: "Obrigatória", period: 1, prerequisites: "" },
    { code: "IC411", name: "Fundamentos Teóricos da Física I", workloadHours: 30, category: "Obrigatória", period: 1, prerequisites: "" },
    { code: "IC251", name: "Matemática I", workloadHours: 60, category: "Obrigatória", period: 1, prerequisites: "" },
    { code: "IC673", name: "Fundamentos de Química", workloadHours: 30, category: "Obrigatória", period: 1, prerequisites: "" },
    { code: "IF126", name: "Ecologia Geral", workloadHours: 30, category: "Obrigatória", period: 1, prerequisites: "" },
    { code: "IQ402", name: "Fundamentos de Química Orgânica", workloadHours: 60, category: "Obrigatória", period: 1, prerequisites: "" },
    { code: "IZ326", name: "Introdução à Zootecnia", workloadHours: 30, category: "Obrigatória", period: 1, prerequisites: "" },

    // ============================
    // OBRIGATÓRIAS — 2º PERÍODO (330h)
    // ============================
    { code: "IB803", name: "Anatomia Comparada dos Animais Domésticos II", workloadHours: 60, category: "Obrigatória", period: 2, prerequisites: "IB802" },
    { code: "IB154", name: "Histologia Básica", workloadHours: 60, category: "Obrigatória", period: 2, prerequisites: "IB511" },
    { code: "IC607", name: "Química Analítica", workloadHours: 30, category: "Obrigatória", period: 2, prerequisites: "IC673" },
    { code: "IQ201", name: "Princípios de Química Analítica Aplicada", workloadHours: 30, category: "Obrigatória", period: 2, prerequisites: "IC673" },
    { code: "IV217", name: "Microbiologia Geral", workloadHours: 60, category: "Obrigatória", period: 2, prerequisites: "IB511" },
    { code: "IC383", name: "Bioquímica para Áreas Agrárias", workloadHours: 60, category: "Obrigatória", period: 2, prerequisites: "IC673, IB511" },
    { code: "IZ353", name: "Exterior e Raças dos Animais Domésticos", workloadHours: 30, category: "Obrigatória", period: 2, prerequisites: "IB802, IZ326" },

    // ============================
    // OBRIGATÓRIAS — 3º PERÍODO (330h)
    // ============================
    { code: "IB610", name: "Anatomia Vegetal", workloadHours: 60, category: "Obrigatória", period: 3, prerequisites: "" },
    { code: "IA328", name: "Fundamentos da Ciência do Solo", workloadHours: 60, category: "Obrigatória", period: 3, prerequisites: "IC607" },
    { code: "IB341", name: "Fisiologia Animal I para Zootecnia", workloadHours: 60, category: "Obrigatória", period: 3, prerequisites: "IC383, IB803" },
    { code: "IB450", name: "Genética Básica", workloadHours: 60, category: "Obrigatória", period: 3, prerequisites: "IB511" },
    { code: "IC280", name: "Estatística Básica", workloadHours: 60, category: "Obrigatória", period: 3, prerequisites: "IC251" },
    { code: "IZ327", name: "Julgamento dos Animais Domésticos", workloadHours: 30, category: "Obrigatória", period: 3, prerequisites: "IZ353" },

    // ============================
    // OBRIGATÓRIAS — 4º PERÍODO (330h)
    // ============================
    { code: "IA322", name: "Fertilidade dos Solos, Manejo e Adubação das Pastagens", workloadHours: 60, category: "Obrigatória", period: 4, prerequisites: "IA328" },
    { code: "IB468", name: "Melhoramento Genético Animal I", workloadHours: 60, category: "Obrigatória", period: 4, prerequisites: "IB450, IC280" },
    { code: "IT551", name: "Introdução à Mecânica dos Tratores e Máquinas Agrícolas", workloadHours: 30, category: "Obrigatória", period: 4, prerequisites: "IC251, IC411" },
    { code: "IB342", name: "Fisiologia Animal II para Zootecnia", workloadHours: 60, category: "Obrigatória", period: 4, prerequisites: "IB341" },
    { code: "IV415", name: "Parasitologia Aplicada à Zootecnia", workloadHours: 60, category: "Obrigatória", period: 4, prerequisites: "IB803 (co-requisito)" },
    { code: "IB315", name: "Fisiologia Vegetal", workloadHours: 60, category: "Obrigatória", period: 4, prerequisites: "IB610" },

    // ============================
    // OBRIGATÓRIAS — 5º PERÍODO (330h)
    // ============================
    { code: "IT856", name: "Desenho Técnico e Construções Rurais", workloadHours: 30, category: "Obrigatória", period: 5, prerequisites: "" },
    { code: "IB469", name: "Melhoramento Genético Animal II", workloadHours: 30, category: "Obrigatória", period: 5, prerequisites: "IB468" },
    { code: "IZ328", name: "Gestão da Produção no Agronegócio", workloadHours: 30, category: "Obrigatória", period: 5, prerequisites: "IC251" },
    { code: "IZ134", name: "Bases da Nutrição Animal", workloadHours: 60, category: "Obrigatória", period: 5, prerequisites: "IB342" },
    { code: "IZ135", name: "Bromatologia Zootécnica", workloadHours: 60, category: "Obrigatória", period: 5, prerequisites: "IB342" },
    { code: "IZ329", name: "Reprodução Animal I", workloadHours: 30, category: "Obrigatória", period: 5, prerequisites: "IB342" },
    { code: "IV160", name: "Higiene Zootécnica", workloadHours: 30, category: "Obrigatória", period: 5, prerequisites: "" },
    { code: "IZ331", name: "Bioclimatologia Animal", workloadHours: 60, category: "Obrigatória", period: 5, prerequisites: "IB342" },

    // ============================
    // OBRIGATÓRIAS — 6º PERÍODO (330h)
    // ============================
    { code: "IZ332", name: "Etologia e Bem-Estar Animal", workloadHours: 30, category: "Obrigatória", period: 6, prerequisites: "IB342" },
    { code: "IZ136", name: "Forragicultura", workloadHours: 60, category: "Obrigatória", period: 6, prerequisites: "IA322, IB315, IT551" },
    { code: "IZ137", name: "Alimentação e Nutrição de Não Ruminantes", workloadHours: 60, category: "Obrigatória", period: 6, prerequisites: "IZ134, IZ135" },
    { code: "IZ138", name: "Alimentação e Nutrição de Ruminantes", workloadHours: 60, category: "Obrigatória", period: 6, prerequisites: "IZ134, IZ135" },
    { code: "IZ139", name: "Alimentação e Nutrição de Cães e Gatos", workloadHours: 30, category: "Obrigatória", period: 6, prerequisites: "IZ134, IZ135" },
    { code: "IZ330", name: "Reprodução Animal II", workloadHours: 60, category: "Obrigatória", period: 6, prerequisites: "IZ329" },
    { code: "IZ333", name: "Melhoramento Animal Aplicado aos Animais Domésticos", workloadHours: 30, category: "Obrigatória", period: 6, prerequisites: "IB469" },

    // ============================
    // OBRIGATÓRIAS — 7º PERÍODO (330h)
    // ============================
    { code: "IZ255", name: "Apicultura", workloadHours: 30, category: "Obrigatória", period: 7, prerequisites: "" },
    { code: "IZ140", name: "Pastagens", workloadHours: 60, category: "Obrigatória", period: 7, prerequisites: "IZ136" },
    { code: "IZ334", name: "Gestão Financeira da Pecuária I", workloadHours: 30, category: "Obrigatória", period: 7, prerequisites: "IZ328" },
    { code: "IZ202", name: "Avicultura", workloadHours: 60, category: "Obrigatória", period: 7, prerequisites: "IZ137, IZ330, IZ333" },
    { code: "IZ256", name: "Suinocultura", workloadHours: 60, category: "Obrigatória", period: 7, prerequisites: "IZ137, IZ330, IZ333" },
    { code: "IZ243", name: "Aquicultura Continental", workloadHours: 60, category: "Obrigatória", period: 7, prerequisites: "IZ134" },
    { code: "IT224", name: "Princípios de Tecnologia de Produtos de Origem Animal", workloadHours: 30, category: "Obrigatória", period: 7, prerequisites: "IV217" },

    // ============================
    // OBRIGATÓRIAS — 8º PERÍODO (330h)
    // ============================
    { code: "IZ257", name: "Caprinocultura", workloadHours: 60, category: "Obrigatória", period: 8, prerequisites: "IZ138, IZ330, IZ333" },
    { code: "IZ250", name: "Equideocultura", workloadHours: 60, category: "Obrigatória", period: 8, prerequisites: "IZ137, IZ330, IZ333" },
    { code: "IZ232", name: "Bovinocultura de Leite", workloadHours: 60, category: "Obrigatória", period: 8, prerequisites: "IZ138, IZ330, IZ333" },
    { code: "IZ233", name: "Bovinocultura de Corte", workloadHours: 60, category: "Obrigatória", period: 8, prerequisites: "IZ138, IZ330, IZ333" },
    { code: "IZ241", name: "Aquicultura Marinha", workloadHours: 60, category: "Obrigatória", period: 8, prerequisites: "IZ134" },
    { code: "IZ236", name: "Produção de Animais para Biotério", workloadHours: 30, category: "Obrigatória", period: 8, prerequisites: "IZ134, IZ332" },

    // ============================
    // OBRIGATÓRIAS — 9º PERÍODO (330h)
    // ============================
    { code: "IZ248", name: "Produção de Cães e Gatos", workloadHours: 30, category: "Obrigatória", period: 9, prerequisites: "IZ139, IZ330, IZ333" },
    { code: "IZ258", name: "Ovinocultura", workloadHours: 60, category: "Obrigatória", period: 9, prerequisites: "IZ138, IZ330, IZ333" },
    { code: "IZ141", name: "Formulação de Rações", workloadHours: 30, category: "Obrigatória", period: 9, prerequisites: "IZ134, IZ135" },
    { code: "IZ142", name: "Fabricação de Rações", workloadHours: 30, category: "Obrigatória", period: 9, prerequisites: "IZ134, IZ135" },
    { code: "IZ235", name: "Comércio de Insumos e Produtos Zootécnicos", workloadHours: 30, category: "Obrigatória", period: 9, prerequisites: "IZ334" },
    { code: "IZ335", name: "Planejamento do Empreendimento Pecuário", workloadHours: 30, category: "Obrigatória", period: 9, prerequisites: "IZ334" },
    { code: "IZ336", name: "Avaliação de Carcaça e Qualidade da Carne", workloadHours: 60, category: "Obrigatória", period: 9, prerequisites: "IZ327" },
    { code: "IZ237", name: "Trabalho de Conclusão de Curso em Zootecnia I", workloadHours: 30, category: "Obrigatória", period: 9, prerequisites: "Cursando no mínimo 9º período" },
    { code: "AA072", name: "Trabalho de Conclusão de Curso em Zootecnia II", workloadHours: 30, category: "Obrigatória", period: 9, prerequisites: "IZ237 (co-requisito)" },

    // ============================
    // OBRIGATÓRIAS — 10º PERÍODO (200h)
    // ============================
    { code: "AA073", name: "Estágio Obrigatório em Zootecnia", workloadHours: 200, category: "Obrigatória", period: 10, prerequisites: "AA072 (co-requisito)" },

    // ============================
    // OPTATIVAS OFICIAIS DA MATRIZ 2023 (30h)
    // ============================
    { code: "IZ337", name: "Bioética na Zootecnia", workloadHours: 30, category: "Optativa", period: null, prerequisites: "" },
    { code: "IZ351", name: "Planejamento das Instalações Zootécnicas", workloadHours: 30, category: "Optativa", period: null, prerequisites: "" },
    { code: "IZ339", name: "Sistemas de Informações na Pecuária", workloadHours: 30, category: "Optativa", period: null, prerequisites: "" },
    { code: "IZ340", name: "Manejo Reprodutivo", workloadHours: 30, category: "Optativa", period: null, prerequisites: "" },
    { code: "IZ341", name: "Tecnologias e Boas Práticas no Abate", workloadHours: 30, category: "Optativa", period: null, prerequisites: "" },
    { code: "IZ246", name: "Produção de Bubalinos", workloadHours: 30, category: "Optativa", period: null, prerequisites: "" },
    { code: "IZ234", name: "Pesquisa na Zootecnia", workloadHours: 30, category: "Optativa", period: null, prerequisites: "" },
    { code: "IZ244", name: "Produção de Animais Silvestres", workloadHours: 30, category: "Optativa", period: null, prerequisites: "" },
    { code: "IZ215", name: "Sericicultura", workloadHours: 30, category: "Optativa", period: null, prerequisites: "" },
    { code: "IZ263", name: "Zootecnia de Precisão", workloadHours: 30, category: "Optativa", period: null, prerequisites: "" },
    { code: "IZ143", name: "Alimentação e Nutrição de Equinos", workloadHours: 30, category: "Optativa", period: null, prerequisites: "" },
    { code: "IZ144", name: "Conservação de Forragens", workloadHours: 30, category: "Optativa", period: null, prerequisites: "" },
    { code: "IZ145", name: "Nutrição Aplicada a Aves", workloadHours: 30, category: "Optativa", period: null, prerequisites: "" },
    { code: "IZ146", name: "Nutrição Aplicada a Suínos", workloadHours: 30, category: "Optativa", period: null, prerequisites: "" },
    { code: "IZ147", name: "Produção de Forragem em Sistemas Integrados", workloadHours: 30, category: "Optativa", period: null, prerequisites: "" },
    { code: "IE373", name: "Cultura Afro-Brasileira", workloadHours: 30, category: "Optativa", period: null, prerequisites: "" },
    { code: "IE415", name: "Direitos Humanos e Educação", workloadHours: 30, category: "Optativa", period: null, prerequisites: "" },
    { code: "IC290", name: "Introdução à Computação", workloadHours: 30, category: "Optativa", period: null, prerequisites: "" },
    { code: "IH185", name: "Legislação Agrária", workloadHours: 30, category: "Optativa", period: null, prerequisites: "" },
    { code: "IH902", name: "Língua Brasileira de Sinais (LIBRAS)", workloadHours: 30, category: "Optativa", period: null, prerequisites: "" },

    // ============================
    // ATIVIDADES DE EXTENSÃO — AEIZ001 a AEIZ024 (30h)
    // ============================
    { code: "AEIZ001", name: "Extensão em Avaliação de Ruminantes", workloadHours: 30, category: "Extensão", period: null, prerequisites: "" },
    { code: "AEIZ002", name: "Extensão em Avaliação de Animais Não Ruminantes", workloadHours: 30, category: "Extensão", period: null, prerequisites: "" },
    { code: "AEIZ003", name: "Extensão em Bioclimatologia Animal", workloadHours: 30, category: "Extensão", period: null, prerequisites: "" },
    { code: "AEIZ004", name: "Extensão em Avaliação de Carcaças e Carnes", workloadHours: 30, category: "Extensão", period: null, prerequisites: "" },
    { code: "AEIZ005", name: "Extensão em Etologia Animal", workloadHours: 30, category: "Extensão", period: null, prerequisites: "" },
    { code: "AEIZ006", name: "Extensão em Instalações Zootécnicas", workloadHours: 30, category: "Extensão", period: null, prerequisites: "" },
    { code: "AEIZ007", name: "Extensão em Planejamento Zootécnico", workloadHours: 30, category: "Extensão", period: null, prerequisites: "" },
    { code: "AEIZ008", name: "Extensão em Reprodução Animal", workloadHours: 30, category: "Extensão", period: null, prerequisites: "" },
    { code: "AEIZ009", name: "Extensão em Conservação de Forragens", workloadHours: 30, category: "Extensão", period: null, prerequisites: "" },
    { code: "AEIZ010", name: "Extensão em Controle de Plantas Invasoras nas Pastagens", workloadHours: 30, category: "Extensão", period: null, prerequisites: "" },
    { code: "AEIZ011", name: "Extensão em Fabricação de Rações", workloadHours: 30, category: "Extensão", period: null, prerequisites: "" },
    { code: "AEIZ012", name: "Extensão em Forragicultura", workloadHours: 30, category: "Extensão", period: null, prerequisites: "" },
    { code: "AEIZ013", name: "Extensão em Nutrição de Animais Não Ruminantes", workloadHours: 30, category: "Extensão", period: null, prerequisites: "" },
    { code: "AEIZ014", name: "Extensão em Nutrição de Ruminantes", workloadHours: 30, category: "Extensão", period: null, prerequisites: "" },
    { code: "AEIZ015", name: "Extensão em Pastagens", workloadHours: 30, category: "Extensão", period: null, prerequisites: "" },
    { code: "AEIZ016", name: "Extensão em Produção de Forragens em Sistemas Integrados", workloadHours: 30, category: "Extensão", period: null, prerequisites: "" },
    { code: "AEIZ017", name: "Extensão em Aquicultura", workloadHours: 30, category: "Extensão", period: null, prerequisites: "" },
    { code: "AEIZ018", name: "Extensão em Avicultura", workloadHours: 30, category: "Extensão", period: null, prerequisites: "" },
    { code: "AEIZ019", name: "Extensão em Bovinocultura de Corte", workloadHours: 30, category: "Extensão", period: null, prerequisites: "" },
    { code: "AEIZ020", name: "Extensão em Bovinocultura de Leite", workloadHours: 30, category: "Extensão", period: null, prerequisites: "" },
    { code: "AEIZ021", name: "Extensão em Equideocultura", workloadHours: 30, category: "Extensão", period: null, prerequisites: "" },
    { code: "AEIZ022", name: "Extensão em Produção de Pequenos Ruminantes", workloadHours: 30, category: "Extensão", period: null, prerequisites: "" },
    { code: "AEIZ023", name: "Extensão em Produção de Cães e Gatos", workloadHours: 30, category: "Extensão", period: null, prerequisites: "" },
    { code: "AEIZ024", name: "Extensão em Suinocultura", workloadHours: 30, category: "Extensão", period: null, prerequisites: "" },

    // ============================
    // OPTATIVAS EXTRAS / OFERTA SIGAA 2026.2 (Ementas_das_Disciplinas.pdf)
    // ============================
    { code: "IF146", name: "Ecologia Geral", workloadHours: 30, category: "Optativa", period: null, prerequisites: "" },
    { code: "IZ260", name: "Meliponicultura", workloadHours: 30, category: "Optativa", period: null, prerequisites: "" },
    { code: "IA332", name: "Manejo e Conservação do Solo e da Água", workloadHours: 60, category: "Optativa", period: null, prerequisites: "" },
    { code: "IE622", name: "Educação e Relações Etnicorraciais na Escola", workloadHours: 60, category: "Optativa", period: null, prerequisites: "" },
    { code: "IC284", name: "Estatística Experimental", workloadHours: 60, category: "Optativa", period: null, prerequisites: "" },
    { code: "IH447", name: "Extensão Rural", workloadHours: 60, category: "Optativa", period: null, prerequisites: "" },
    { code: "IH504", name: "Ideologia do Moderno no Campo", workloadHours: 60, category: "Optativa", period: null, prerequisites: "" },
    { code: "IH439", name: "Introdução à Filosofia das Ciências Biológicas", workloadHours: 30, category: "Optativa", period: null, prerequisites: "" },
    { code: "IH513", name: "Introdução à Sociologia das Sociedades", workloadHours: 60, category: "Optativa", period: null, prerequisites: "" },
    { code: "IZ229", name: "Manejo de Animais Domésticos", workloadHours: 30, category: "Optativa", period: null, prerequisites: "" },
    { code: "IT461", name: "Materiais e Técnicas de Construção", workloadHours: 60, category: "Optativa", period: null, prerequisites: "" },
    { code: "IT155", name: "Máquinas Agrícolas", workloadHours: 60, category: "Optativa", period: null, prerequisites: "" },
    { code: "IZ111", name: "Plantas Tóxicas", workloadHours: 30, category: "Optativa", period: null, prerequisites: "" },
    { code: "IH507", name: "Política e Economia dos Recursos Naturais e Conflitos Agroambientais", workloadHours: 60, category: "Optativa", period: null, prerequisites: "" },
    { code: "IH510", name: "Política e Relações de Poder no Campo", workloadHours: 60, category: "Optativa", period: null, prerequisites: "" },
    { code: "IZ123", name: "Produção de Sementes e Mudas Forrageiras", workloadHours: 30, category: "Optativa", period: null, prerequisites: "" },
    { code: "IZ226", name: "Ranicultura", workloadHours: 30, category: "Optativa", period: null, prerequisites: "" },
    { code: "IT218", name: "Tecnologia de Carnes, Óleos e Gorduras Animais", workloadHours: 60, category: "Optativa", period: null, prerequisites: "" },
    { code: "IZ131", name: "Cinotecnia", workloadHours: 30, category: "Optativa", period: null, prerequisites: "" },
    { code: "IZ206", name: "Cunicultura", workloadHours: 30, category: "Optativa", period: null, prerequisites: "" },
    { code: "IZ214", name: "Piscicultura", workloadHours: 60, category: "Optativa", period: null, prerequisites: "" },
    { code: "IH101", name: "Administração da Empresa Agrícola", workloadHours: 60, category: "Optativa", period: null, prerequisites: "" },
    { code: "IH210", name: "Economia Agrária", workloadHours: 60, category: "Optativa", period: null, prerequisites: "" }
  ];

  function normalizeText(str) {
    return String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }

  function escapeHtmlFallback(str) {
    if (window.PortalApp && window.PortalApp.Utils && typeof window.PortalApp.Utils.escapeHtml === "function") {
      return window.PortalApp.Utils.escapeHtml(str);
    }
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getCategoryRank(category) {
    if (category === "Obrigatória") return 0;
    if (category === "Optativa") return 1;
    return 2;
  }

  // Deduplica por código e pré-calcula campos normalizados para busca instantânea
  const seenCodes = new Set();
  const INDEXED_ITEMS = [];
  const PUBLIC_ITEMS = [];

  for (let i = 0; i < RAW_SUBJECTS.length; i++) {
    const raw = RAW_SUBJECTS[i];
    const cleanCode = String(raw.code || "").trim().toUpperCase();
    if (!cleanCode || seenCodes.has(cleanCode)) continue;
    seenCodes.add(cleanCode);

    const item = Object.freeze({
      code: cleanCode,
      name: String(raw.name || "").trim(),
      workloadHours: Number(raw.workloadHours) || 30,
      category: raw.category || "Optativa",
      period: raw.period != null ? Number(raw.period) : null,
      prerequisites: String(raw.prerequisites || "").trim()
    });

    const normCode = normalizeText(item.code).replace(/\s+/g, "");
    const normName = normalizeText(item.name);
    const nameWords = normName.split(/[^a-z0-9]+/).filter(Boolean);

    PUBLIC_ITEMS.push(item);
    INDEXED_ITEMS.push({
      item,
      normCode,
      normName,
      nameWords,
      combined: normCode + " " + normName,
      categoryRank: getCategoryRank(item.category),
      periodOrder: item.period != null ? item.period : 99
    });
  }

  Object.freeze(PUBLIC_ITEMS);

  function scoreEntry(entry, normQuery, compactQuery, tokens) {
    // Prioridade máxima: correspondência exata ou por prefixo no código
    if (entry.normCode === compactQuery) return 1000;
    if (compactQuery.length >= 2 && entry.normCode.startsWith(compactQuery)) return 900 - entry.normCode.length;

    // Nome começa exatamente com o termo digitado
    if (entry.normName.startsWith(normQuery)) return 800;

    // Alguma palavra do nome começa com o termo digitado
    for (let i = 0; i < entry.nameWords.length; i++) {
      if (entry.nameWords[i].startsWith(normQuery)) {
        return i === 0 ? 780 : 700 - i * 5;
      }
    }

    // Código contém o termo compacto
    if (compactQuery.length >= 2 && entry.normCode.indexOf(compactQuery) !== -1) {
      return 620;
    }

    // Nome contém a expressão completa
    const idx = entry.normName.indexOf(normQuery);
    if (idx !== -1) {
      return 560 - Math.min(idx, 60);
    }

    // Busca multi-termo: todos os tokens precisam casar em código ou nome
    if (tokens.length > 1) {
      let tokenBonus = 0;
      for (let t = 0; t < tokens.length; t++) {
        const tok = tokens[t];
        if (entry.normCode.startsWith(tok)) {
          tokenBonus += 40;
        } else if (entry.nameWords.some(w => w.startsWith(tok))) {
          tokenBonus += 25;
        } else if (entry.combined.indexOf(tok) !== -1) {
          tokenBonus += 10;
        } else {
          return -1;
        }
      }
      return 420 + tokenBonus;
    }

    return -1;
  }

  function searchCatalog(query, options) {
    const opts = options || {};
    const limit = Number.isFinite(opts.limit) && opts.limit > 0 ? Math.floor(opts.limit) : 10;
    const normQuery = normalizeText(query);

    if (!normQuery) {
      return [];
    }

    const compactQuery = normQuery.replace(/\s+/g, "");
    const tokens = normQuery.split(" ").filter(Boolean);
    const matches = [];

    for (let i = 0; i < INDEXED_ITEMS.length; i++) {
      const entry = INDEXED_ITEMS[i];
      const score = scoreEntry(entry, normQuery, compactQuery, tokens);
      if (score >= 0) {
        matches.push({ entry, score });
      }
    }

    matches.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.entry.categoryRank !== b.entry.categoryRank) return a.entry.categoryRank - b.entry.categoryRank;
      if (a.entry.periodOrder !== b.entry.periodOrder) return a.entry.periodOrder - b.entry.periodOrder;
      if (b.score >= 600 && a.entry.normCode.indexOf(compactQuery) !== -1 && b.entry.normCode.indexOf(compactQuery) !== -1) {
        return a.entry.normCode.localeCompare(b.entry.normCode);
      }
      return a.entry.normName.localeCompare(b.entry.normName);
    });

    return matches.slice(0, limit).map(m => m.entry.item);
  }

  function findByCode(code) {
    const clean = normalizeText(code).replace(/\s+/g, "");
    if (!clean) return null;
    for (let i = 0; i < INDEXED_ITEMS.length; i++) {
      if (INDEXED_ITEMS[i].normCode === clean) {
        return INDEXED_ITEMS[i].item;
      }
    }
    return null;
  }

  function buildNormalizedCharMap(text) {
    const original = String(text || "");
    let norm = "";
    const origIdx = [];
    for (let i = 0; i < original.length; i++) {
      const piece = original[i]
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
      for (let j = 0; j < piece.length; j++) {
        norm += piece[j];
        origIdx.push(i);
      }
    }
    return { original, norm, origIdx };
  }

  function highlightMatch(text, query) {
    const rawText = String(text || "");
    const normQuery = normalizeText(query);
    if (!normQuery) return escapeHtmlFallback(rawText);

    const mapped = buildNormalizedCharMap(rawText);
    const ranges = [];

    function collectTerm(term) {
      if (!term) return false;
      let found = false;
      let startAt = 0;
      while (startAt <= mapped.norm.length - term.length) {
        const pos = mapped.norm.indexOf(term, startAt);
        if (pos === -1) break;
        const startOrig = mapped.origIdx[pos];
        const endOrig = mapped.origIdx[pos + term.length - 1] + 1;
        ranges.push([startOrig, endOrig]);
        found = true;
        startAt = pos + term.length;
      }
      return found;
    }

    const foundFull = collectTerm(normQuery);
    if (!foundFull) {
      const tokens = normQuery.split(" ").filter(Boolean);
      for (let i = 0; i < tokens.length; i++) {
        collectTerm(tokens[i]);
      }
    }

    if (!ranges.length) return escapeHtmlFallback(rawText);

    ranges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const merged = [ranges[0]];
    for (let i = 1; i < ranges.length; i++) {
      const prev = merged[merged.length - 1];
      const curr = ranges[i];
      if (curr[0] <= prev[1]) {
        if (curr[1] > prev[1]) prev[1] = curr[1];
      } else {
        merged.push(curr);
      }
    }

    let html = "";
    let cursor = 0;
    for (let i = 0; i < merged.length; i++) {
      const start = merged[i][0];
      const end = merged[i][1];
      if (start > cursor) {
        html += escapeHtmlFallback(rawText.slice(cursor, start));
      }
      html += '<mark class="catalog-hl">' + escapeHtmlFallback(rawText.slice(start, end)) + "</mark>";
      cursor = end;
    }
    if (cursor < rawText.length) {
      html += escapeHtmlFallback(rawText.slice(cursor));
    }
    return html;
  }

  window.PortalApp.SubjectCatalog = {
    items: PUBLIC_ITEMS,
    normalizeText,
    searchCatalog,
    findByCode,
    highlightMatch
  };
})();
