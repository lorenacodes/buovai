/**
 * Interações gerais que não fazem parte do arquivo de design em si:
 * reveal-on-scroll (o mockup é estático, isso só suaviza a rolagem) e o
 * ano corrente no rodapé.
 */
(function () {
  "use strict";

  // ---- Reveal on scroll ----
  const revealTargets = document.querySelectorAll("[data-reveal]");
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1, rootMargin: "0px 0px -60px 0px" }
  );
  revealTargets.forEach((el) => observer.observe(el));

  // Exposto para elementos renderizados dinamicamente (cards do portfólio)
  window.buovaiReveal = function (elements) {
    elements.forEach((el) => {
      el.setAttribute("data-reveal", "");
      requestAnimationFrame(() => observer.observe(el));
    });
  };

  // ---- Ano corrente ----
  const yearEl = document.getElementById("current-year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // ---- Menu mobile: abaixo de 1100px os links do cabeçalho (.nav-wide)
  // somem e, antes, não sobrava nenhum jeito de navegar pelo celular —
  // agora o hamburguer (.nav-narrow) abre um menu de tela cheia com os
  // mesmos links (pedido da Lorena).
  const navToggle = document.getElementById("navToggle");
  const navMobile = document.getElementById("navMobile");
  const navMobileClose = document.getElementById("navMobileClose");
  const portalBtnMobile = document.getElementById("portalBtnMobile");
  if (navToggle && navMobile) {
    const openNav = () => {
      navMobile.style.display = "block";
      document.body.style.overflow = "hidden";
      navToggle.setAttribute("aria-expanded", "true");
    };
    const closeNav = () => {
      navMobile.style.display = "none";
      document.body.style.overflow = "";
      navToggle.setAttribute("aria-expanded", "false");
    };
    navToggle.addEventListener("click", openNav);
    if (navMobileClose) navMobileClose.addEventListener("click", closeNav);
    navMobile.querySelectorAll("a").forEach((a) => a.addEventListener("click", closeNav));
    if (portalBtnMobile) {
      portalBtnMobile.addEventListener("click", () => {
        closeNav();
        const portalBtn = document.getElementById("portalBtn");
        if (portalBtn) portalBtn.click();
      });
    }
    window.addEventListener("resize", () => { if (window.innerWidth >= 1100) closeNav(); });
  }

  // ---- Menu inferior (<1100px): "Menu" abre o mesmo menu de tela cheia
  // do hamburguer, e o item da seção que está na tela fica destacado.
  (function () {
    const bn = document.getElementById("bottomNav");
    if (!bn) return;
    const bnMenu = document.getElementById("bnMenu");
    const toggle = document.getElementById("navToggle");
    if (bnMenu && toggle) bnMenu.addEventListener("click", () => toggle.click());
    const items = {};
    bn.querySelectorAll("[data-bn]").forEach((el) => { items[el.dataset.bn] = el; });
    const setActive = (id) => {
      Object.keys(items).forEach((k) => items[k].classList.toggle("is-active", k === id));
    };
    if (!("IntersectionObserver" in window)) return;
    const vis = {};
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { vis[e.target.id] = e.isIntersecting ? e.intersectionRatio : 0; });
      let best = null, bestR = 0;
      Object.keys(items).forEach((id) => { if ((vis[id] || 0) > bestR) { best = id; bestR = vis[id]; } });
      setActive(best);
    }, { threshold: [0, .15, .3, .5, .75] });
    Object.keys(items).forEach((id) => { const s = document.getElementById(id); if (s) io.observe(s); });
  })();


  // O CTA do cabeçalho ("Contar meu problema") só aparecia depois que o
  // hero saía de vista — até lá o cabeçalho ficava só com os links e o
  // botão fantasma "Área do cliente", com um vão grande sem nenhuma ação
  // comercial (pedido da Lorena: cabeçalho pouco comercial e com espaço
  // mal aproveitado). Agora fica sempre visível no desktop, junto com o
  // resto (escondido no celular/tablet estreito como os demais, via
  // .nav-notnarrow).

  // ---- Modal "Área do cliente": porte literal de loginOpen/loginAsCli/
  // loginAsAdm/loginForm/loginSent/loginMagic/loginSubmit do arquivo
  // original. Autenticação real (Supabase Auth) embutida no próprio
  // modal — mesma lógica de painel/login.html (signInWithPassword/
  // signInWithOtp + rpc is_admin), mas sem navegar para nenhuma outra
  // página até o login funcionar. Cliente autenticado vai para
  // painel/portal.html (porte real, com banco de dados, do "Buov
  // Portal v2.dc.html" enviado). ----
  const loginModal = document.getElementById("loginModal");
  const portalBtn = document.getElementById("portalBtn");
  if (loginModal && portalBtn && window.buovaiClient) {
    const headEl = document.getElementById("loginModalHead");
    const clientBtn = document.getElementById("loginRoleClient");
    const adminBtn = document.getElementById("loginRoleAdmin");
    const closeBtn = document.getElementById("loginModalClose");
    const skipLink = document.getElementById("loginModalSkip");
    const formEl = document.getElementById("loginForm");
    const sentView = document.getElementById("loginSentView");
    const sentEmailEl = document.getElementById("loginSentEmail");
    const backBtn = document.getElementById("loginBackBtn");
    const emailEl = document.getElementById("loginEmail");
    const passEl = document.getElementById("loginPass");
    const passField = document.getElementById("loginPassField");
    const otpHint = document.getElementById("loginOtpHint");
    const toggleOtpBtn = document.getElementById("loginToggleOtp");
    const errEl = document.getElementById("loginErr");
    const submitBtn = document.getElementById("loginSubmitBtn");
    const googleBtn = document.getElementById("loginGoogleBtn");
    const passToggleBtn = document.getElementById("loginPassToggle");

    // Botão de olho pra ver a senha enquanto digita (pedido da Lorena).
    if (passToggleBtn) {
      const openIcon = passToggleBtn.querySelector("[data-eye-open]");
      const closedIcon = passToggleBtn.querySelector("[data-eye-closed]");
      passToggleBtn.addEventListener("click", () => {
        const show = passEl.type === "password";
        passEl.type = show ? "text" : "password";
        openIcon.hidden = show;
        closedIcon.hidden = !show;
        passToggleBtn.setAttribute("aria-label", show ? "Ocultar senha" : "Mostrar senha");
        passToggleBtn.setAttribute("aria-pressed", String(show));
      });
    }

    let role = "client";
    let otpMode = false;

    function setRole(r) {
      role = r;
      const isAdmin = role === "admin";
      headEl.textContent = isAdmin ? "Entre no painel de administração." : "Entre para acompanhar o seu projeto.";
      clientBtn.style.background = isAdmin ? "transparent" : "#0e0f0b";
      clientBtn.style.color = isAdmin ? "#0e0f0b" : "#fffceb";
      adminBtn.style.background = isAdmin ? "#0e0f0b" : "transparent";
      adminBtn.style.color = isAdmin ? "#fffceb" : "#0e0f0b";
    }

    // Alterna entre "entrar com senha" e "primeiro acesso por link de
    // e-mail" — mesmo padrão já usado em painel/login.html. Resolve a
    // confusão de ter o campo de senha visível junto do link de acesso
    // (pedido da Lorena: quem clica em "primeiro acesso" deve só
    // preencher o e-mail, sem parecer que senha é obrigatória).
    function setOtpMode(on) {
      otpMode = on;
      passField.style.display = on ? "none" : "flex";
      passEl.required = false;
      otpHint.style.display = on ? "block" : "none";
      submitBtn.textContent = on ? "Enviar link por e-mail" : "Entrar";
      toggleOtpBtn.textContent = on ? "Já tem senha? Entrar com e-mail e senha" : "Primeiro acesso ou esqueceu a senha? Entre por link de e-mail";
    }

    function showForm() {
      sentView.style.display = "none";
      formEl.style.display = "flex";
    }
    function showSent(email) {
      sentEmailEl.textContent = email;
      sentView.style.display = "flex";
      formEl.style.display = "none";
    }
    function showErr(msg) {
      errEl.textContent = msg;
      errEl.style.display = "block";
    }
    function clearErr() {
      errEl.style.display = "none";
    }

    function openModal() {
      setRole("client");
      setOtpMode(false);
      showForm();
      clearErr();
      formEl.reset();
      if (passToggleBtn && passEl.type === "text") passToggleBtn.click();
      loginModal.style.display = "flex";
    }
    function closeModal() {
      loginModal.style.display = "none";
    }

    portalBtn.addEventListener("click", openModal);
    closeBtn.addEventListener("click", closeModal);
    skipLink.addEventListener("click", closeModal);
    clientBtn.addEventListener("click", () => setRole("client"));
    adminBtn.addEventListener("click", () => setRole("admin"));
    toggleOtpBtn.addEventListener("click", () => { setOtpMode(!otpMode); clearErr(); });
    backBtn.addEventListener("click", () => { showForm(); clearErr(); });
    emailEl.addEventListener("input", clearErr);
    passEl.addEventListener("input", clearErr);
    loginModal.addEventListener("click", (e) => {
      if (e.target === loginModal) closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && loginModal.style.display === "flex") closeModal();
    });

    async function goToPanel() {
      window.location.href = "painel/portal.html";
    }

    formEl.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = emailEl.value.trim();

      if (otpMode) {
        if (!email.includes("@")) {
          showErr("Preencha o e-mail.");
          return;
        }
        clearErr();
        submitBtn.disabled = true;
        submitBtn.textContent = "Verificando...";

        // Só manda o link se esse e-mail já foi liberado por um
        // administrador (tabela clients ou admins) — sem isso, qualquer
        // e-mail digitado criava uma conta nova sozinho (pedido da
        // Lorena: mostrar claramente que o acesso precisa já existir).
        const { data: hasAccess, error: checkError } = await window.buovaiClient.rpc("email_has_access", { p_email: email });

        if (checkError) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Enviar link por e-mail";
          showErr("Não foi possível verificar o acesso agora. Tente de novo em instantes.");
          return;
        }

        if (!hasAccess) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Enviar link por e-mail";
          showErr("Esse e-mail ainda não tem acesso liberado. Peça para quem administra o seu projeto te adicionar.");
          return;
        }

        const redirectTo = window.location.origin + window.location.pathname.replace(/\/[^/]*$/, "/painel/set-password.html");
        const { error } = await window.buovaiClient.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo } });
        submitBtn.disabled = false;
        submitBtn.textContent = "Enviar link por e-mail";
        if (error) {
          showErr("Não foi possível enviar o link agora. Tente de novo em instantes.");
          return;
        }
        showSent(email);
        return;
      }

      const pass = passEl.value;
      if (!email || !pass) {
        showErr("Preencha e-mail e senha.");
        return;
      }
      clearErr();
      submitBtn.disabled = true;
      submitBtn.textContent = "Entrando...";
      const { error } = await window.buovaiClient.auth.signInWithPassword({ email, password: pass });
      submitBtn.disabled = false;
      submitBtn.textContent = "Entrar";
      if (error) {
        showErr("E-mail ou senha incorretos.");
        return;
      }
      await goToPanel();
    });

    googleBtn.addEventListener("click", async () => {
      googleBtn.disabled = true;
      const redirectTo = window.location.origin + window.location.pathname.replace(/\/[^/]*$/, "/painel/portal.html");
      const { error } = await window.buovaiClient.auth.signInWithOAuth({ provider: "google", options: { redirectTo } });
      if (error) {
        googleBtn.disabled = false;
        showErr("Login com Google ainda não está disponível. Use e-mail e senha, ou o link de acesso.");
      }
    });

    // Se já tem sessão ativa, nem precisa abrir o modal de login —
    // manda direto pro painel certo ao clicar.
    window.buovaiClient.auth.getSession().then((res) => {
      if (!res.data.session) return;
      portalBtn.removeEventListener("click", openModal);
      portalBtn.addEventListener("click", (e) => {
        e.preventDefault();
        goToPanel();
      });
    });
  }
})();
