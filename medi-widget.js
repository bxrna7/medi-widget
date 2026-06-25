/* =====================================================================
   MEDI IMÓVEIS — Widget de Captação de Leads (v3)
   Configurado para enviar leads ao n8n (porta de entrada → Airtable → Agente IA)
   ---------------------------------------------------------------------
   Como usar:
   1) Hospede este arquivo (ou cole via Google Tag Manager - Custom HTML).
   2) Os dados de configuração estão em MEDI_CONFIG abaixo.
   3) Pronto: o visitante conversa, o widget capta o lead e dispara seu fluxo.
   ===================================================================== */

(function () {
  "use strict";

  /* ---------------------------- CONFIG ---------------------------- */
  const MEDI_CONFIG = {
    // URL da porta de entrada no n8n (cria o lead no Airtable e dispara o agente)
    crmWebhook: "https://bernaxmedi.app.n8n.cloud/webhook/novo-lead-site",
    // WhatsApp comercial da Medi (para o botao "falar agora")
    whatsapp: "5511985094069",
    // Cores da marca
    brand: "#490126",
    brandText: "#ffffff",
  };

  // Evita carregar o widget duas vezes
  if (window.__mediWidgetLoaded) return;
  window.__mediWidgetLoaded = true;

  /* ----------------------- ESTADO DO LEAD ------------------------- */
  const lead = {
    nome: "",
    whatsapp: "",
    finalidade: "",
    tipo: "",
    bairro: "",
    faixa: "",
    interesse: "",
    origem: "Site/Widget",
  };

  // Opcoes (faixa com os MESMOS valores do Airtable para evitar conflito)
  const OP_FINALIDADE = ["Morar", "Investir", "Alugar", "Vender"];
  const OP_TIPO = ["Apartamento", "Cobertura", "Casa", "Studio", "Comercial"];
  const OP_FAIXA = ["Ate R$ 1 mi", "R$ 1\u20132 mi", "R$ 2\u20134 mi", "Acima de R$ 4 mi"];

  /* ----------------------- SHADOW DOM ----------------------------- */
  const host = document.createElement("div");
  host.id = "medi-widget-host";
  document.body.appendChild(host);
  const root = host.attachShadow({ mode: "open" });

  const style = document.createElement("style");
  style.textContent = `
    :host { all: initial; }
    * { box-sizing: border-box; font-family: -apple-system, "Segoe UI", Roboto, sans-serif; }
    .launcher {
      position: fixed; bottom: 24px; right: 24px; z-index: 2147483000;
      width: 60px; height: 60px; border-radius: 50%;
      background: ${MEDI_CONFIG.brand}; color: ${MEDI_CONFIG.brandText};
      border: none; cursor: pointer; box-shadow: 0 6px 20px rgba(0,0,0,.25);
      font-size: 26px; display: flex; align-items: center; justify-content: center;
      transition: transform .15s ease;
    }
    .launcher:hover { transform: scale(1.06); }
    .panel {
      position: fixed; bottom: 96px; right: 24px; z-index: 2147483000;
      width: 360px; max-width: calc(100vw - 32px); height: 520px; max-height: calc(100vh - 130px);
      background: #fff; border-radius: 16px; overflow: hidden; display: none;
      flex-direction: column; box-shadow: 0 12px 40px rgba(0,0,0,.28);
    }
    .panel.open { display: flex; }
    .header {
      background: ${MEDI_CONFIG.brand}; color: #fff; padding: 16px 18px;
      display: flex; align-items: center; gap: 10px;
    }
    .header h3 { margin: 0; font-size: 16px; font-weight: 600; }
    .header small { display: block; font-size: 12px; opacity: .85; font-weight: 400; }
    .header .close { margin-left: auto; background: none; border: none; color: #fff; font-size: 20px; cursor: pointer; }
    .body { flex: 1; overflow-y: auto; padding: 16px; background: #faf7f8; }
    .msg { margin-bottom: 12px; max-width: 85%; padding: 10px 14px; border-radius: 14px; font-size: 14px; line-height: 1.45; }
    .msg.bot { background: #fff; border: 1px solid #eee; color: #222; border-bottom-left-radius: 4px; }
    .msg.user { background: ${MEDI_CONFIG.brand}; color: #fff; margin-left: auto; border-bottom-right-radius: 4px; }
    .options { display: flex; flex-wrap: wrap; gap: 8px; margin: 6px 0 14px; }
    .opt {
      background: #fff; border: 1px solid ${MEDI_CONFIG.brand}; color: ${MEDI_CONFIG.brand};
      padding: 8px 12px; border-radius: 999px; font-size: 13px; cursor: pointer;
    }
    .opt:hover { background: ${MEDI_CONFIG.brand}; color: #fff; }
    .footer { border-top: 1px solid #eee; padding: 10px; background: #fff; display: flex; gap: 8px; }
    .footer input {
      flex: 1; border: 1px solid #ddd; border-radius: 999px; padding: 10px 14px; font-size: 14px; outline: none;
    }
    .footer input:focus { border-color: ${MEDI_CONFIG.brand}; }
    .footer button {
      background: ${MEDI_CONFIG.brand}; color: #fff; border: none; border-radius: 999px;
      width: 42px; height: 42px; cursor: pointer; font-size: 16px;
    }
    .wa {
      display: block; text-align: center; font-size: 12px; color: ${MEDI_CONFIG.brand};
      text-decoration: none; padding: 8px; border-top: 1px solid #f0e6ea; background:#fff;
    }
  `;
  root.appendChild(style);

  /* ----------------------- MARKUP --------------------------------- */
  const launcher = document.createElement("button");
  launcher.className = "launcher";
  launcher.innerHTML = "\u{1F4AC}";
  launcher.setAttribute("aria-label", "Falar com a Medi");
  root.appendChild(launcher);

  const panel = document.createElement("div");
  panel.className = "panel";
  panel.innerHTML = `
    <div class="header">
      <div>
        <h3>Medi Imoveis</h3>
        <small>Curadoria de alto padrao - online</small>
      </div>
      <button class="close" aria-label="Fechar">&times;</button>
    </div>
    <div class="body" id="medi-body"></div>
    <div class="footer" id="medi-footer" style="display:none;">
      <input id="medi-input" type="text" placeholder="Digite aqui..." />
      <button id="medi-send">&#10148;</button>
    </div>
    <a class="wa" id="medi-wa" target="_blank" rel="noopener">Prefere falar agora? Chamar no WhatsApp</a>
  `;
  root.appendChild(panel);

  const bodyEl = panel.querySelector("#medi-body");
  const footerEl = panel.querySelector("#medi-footer");
  const inputEl = panel.querySelector("#medi-input");
  const sendEl = panel.querySelector("#medi-send");
  const waEl = panel.querySelector("#medi-wa");
  waEl.href = `https://wa.me/${MEDI_CONFIG.whatsapp}`;

  /* ----------------------- HELPERS -------------------------------- */
  function botMsg(text) {
    const d = document.createElement("div");
    d.className = "msg bot";
    d.textContent = text;
    bodyEl.appendChild(d);
    bodyEl.scrollTop = bodyEl.scrollHeight;
  }
  function userMsg(text) {
    const d = document.createElement("div");
    d.className = "msg user";
    d.textContent = text;
    bodyEl.appendChild(d);
    bodyEl.scrollTop = bodyEl.scrollHeight;
  }
  function showOptions(opts, onPick) {
    const wrap = document.createElement("div");
    wrap.className = "options";
    opts.forEach((o) => {
      const b = document.createElement("button");
      b.className = "opt";
      b.textContent = o;
      b.onclick = () => {
        wrap.remove();
        userMsg(o);
        onPick(o);
      };
      wrap.appendChild(b);
    });
    bodyEl.appendChild(wrap);
    bodyEl.scrollTop = bodyEl.scrollHeight;
  }
  function askText(placeholder, onAnswer) {
    footerEl.style.display = "flex";
    inputEl.placeholder = placeholder || "Digite aqui...";
    inputEl.focus();
    const handler = () => {
      const v = inputEl.value.trim();
      if (!v) return;
      inputEl.value = "";
      footerEl.style.display = "none";
      userMsg(v);
      sendEl.removeEventListener("click", handler);
      inputEl.removeEventListener("keydown", keyHandler);
      onAnswer(v);
    };
    const keyHandler = (e) => { if (e.key === "Enter") handler(); };
    sendEl.addEventListener("click", handler);
    inputEl.addEventListener("keydown", keyHandler);
  }
  function ga(event, params) {
    try {
      if (window.dataLayer) window.dataLayer.push(Object.assign({ event: event }, params || {}));
      if (typeof window.gtag === "function") window.gtag("event", event, params || {});
    } catch (e) {}
  }

  /* ----------------------- FLUXO DA CONVERSA ---------------------- */
  let started = false;
  function startFlow() {
    if (started) return;
    started = true;
    ga("medi_widget_open", {});
    botMsg("Ola! Sou o assistente da Medi Imoveis. Vou te ajudar a encontrar o imovel ideal - leva menos de 1 minuto.");
    setTimeout(() => {
      botMsg("Para comecar, qual o seu nome?");
      askText("Seu nome", (v) => { lead.nome = v; stepFinalidade(); });
    }, 500);
  }
  function stepFinalidade() {
    botMsg(`Prazer, ${lead.nome.split(" ")[0]}! O que voce procura?`);
    showOptions(OP_FINALIDADE, (v) => { lead.finalidade = v; stepTipo(); });
  }
  function stepTipo() {
    botMsg("Que tipo de imovel?");
    showOptions(OP_TIPO, (v) => { lead.tipo = v; stepBairro(); });
  }
  function stepBairro() {
    botMsg("Em qual bairro ou regiao? (pode ser mais de um)");
    askText("Ex.: Analia Franco, Tatuape...", (v) => { lead.bairro = v; stepFaixa(); });
  }
  function stepFaixa() {
    botMsg("Qual a faixa de investimento?");
    showOptions(OP_FAIXA, (v) => { lead.faixa = v; stepInteresse(); });
  }
  function stepInteresse() {
    botMsg("Me conte em uma frase o que seria o imovel ideal pra voce:");
    askText("Ex.: 3 quartos, varanda gourmet, perto do metro...", (v) => { lead.interesse = v; stepWhatsapp(); });
  }
  function stepWhatsapp() {
    botMsg("Perfeito! Por ultimo, qual seu WhatsApp para um consultor te enviar as melhores opcoes?");
    askText("(11) 99999-9999", (v) => { lead.whatsapp = v; finish(); });
  }

  function finish() {
    botMsg("Prontinho! Ja estou enviando suas preferencias para nossa equipe. Um consultor vai te chamar no WhatsApp em breve com opcoes selecionadas.");
    ga("medi_lead_capturado", { finalidade: lead.finalidade, tipo: lead.tipo });
    sendLead();
    setTimeout(() => {
      botMsg("Se preferir adiantar, voce tambem pode falar com a gente agora mesmo no WhatsApp abaixo.");
    }, 800);
  }

  /* ----------------------- ENVIO AO N8N --------------------------- */
  function sendLead() {
    const payload = {
      nome: lead.nome,
      whatsapp: lead.whatsapp,
      email: "",
      origem: lead.origem,
      finalidade: lead.finalidade,
      tipo: lead.tipo,
      bairro: lead.bairro,
      faixa: lead.faixa,
      interesse: lead.interesse,
    };
    fetch(MEDI_CONFIG.crmWebhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
    })
      .then(() => ga("medi_lead_enviado", {}))
      .catch((err) => {
        console.warn("Medi widget: falha ao enviar lead", err);
        botMsg("Tivemos um probleminha ao registrar. Por favor, fale com a gente no WhatsApp abaixo.");
      });
  }

  /* ----------------------- EVENTOS UI ----------------------------- */
  function openPanel() { panel.classList.add("open"); startFlow(); }
  function closePanel() { panel.classList.remove("open"); }
  launcher.addEventListener("click", () => panel.classList.contains("open") ? closePanel() : openPanel());
  panel.querySelector(".close").addEventListener("click", closePanel);
})();
