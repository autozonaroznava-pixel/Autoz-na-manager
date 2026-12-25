import React, { useEffect, useState } from "react";
import { supabase } from "./supabase.js";

const money = (n) => Number(n || 0).toLocaleString("sk-SK", {
  style: "currency",
  currency: "EUR"
});

const emptyPart = () => ({
  name: "",
  cost: "",
  qty: 1,
  margin: 20
});

const now = new Date();

export default function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [jobs, setJobs] = useState([]);
  const [expenses, setExpenses] = useState([]);

  const [page, setPage] = useState("dashboard");
  const [error, setError] = useState("");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [customer, setCustomer] = useState("");
  const [phone, setPhone] = useState("");
  const [car, setCar] = useState("");
  const [plate, setPlate] = useState("");
  const [fault, setFault] = useState("");

  const [parts, setParts] = useState([emptyPart()]);
  const [hours, setHours] = useState("0");
  const [minutes, setMinutes] = useState("0");
  const [other, setOther] = useState("0");

  const [status, setStatus] = useState("Rozpracovaná");
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState(null);

  // VÝDAVKY

  const [selectedMonth, setSelectedMonth] = useState(
    now.getMonth() + 1
  );

  const [selectedYear, setSelectedYear] = useState(
    now.getFullYear()
  );

  const [expenseName, setExpenseName] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseEditingId, setExpenseEditingId] = useState(null);
  const [expenseSaving, setExpenseSaving] = useState(false);

  const months = [
    "Január", "Február", "Marec", "Apríl",
    "Máj", "Jún", "Júl", "August",
    "September", "Október", "November", "December"
  ];

  // VÝPOČET ZÁKAZKY

  const purchase = parts.reduce(
    (s, p) => s + Number(p.cost || 0) * Number(p.qty || 0),
    0
  );

  const sale = parts.reduce(
    (s, p) =>
      s +
      Number(p.cost || 0) *
      Number(p.qty || 0) *
      (1 + Number(p.margin || 0) / 100),
    0
  );

  const labor = (
    Number(hours || 0) +
    Number(minutes || 0) / 60
  ) * 30;

  const total = sale + labor;
  const profit = total - purchase - Number(other || 0);

  // VÝDAVKY ZA VYBRANÝ MESIAC

  const monthExpenses = expenses.filter(e =>
    Number(e.mesiac) === Number(selectedMonth) &&
    Number(e.rok) === Number(selectedYear)
  );

  const monthlyExpenseTotal = monthExpenses.reduce(
    (s, e) => s + Number(e.suma || 0),
    0
  );

  // CELKOVÝ ZISK ZO VŠETKÝCH ZÁKAZIEK

  const totalJobsProfit = jobs.reduce(
    (sum, job) => sum + Number(job.zisk || 0),
    0
  );

  // SÚČET VŠETKÝCH VÝDAVKOV

  const totalExpenses = expenses.reduce(
    (sum, expense) => sum + Number(expense.suma || 0),
    0
  );

  // KONEČNÝ PREVÁDZKOVÝ ZISK

  const operatingProfit = totalJobsProfit - totalExpenses;

  // PRIHLÁSENIE

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;

      if (error) setError(error.message);

      setSession(data?.session || null);
      setLoading(false);
    });

    const { data: listener } =
      supabase.auth.onAuthStateChange(
        (_event, newSession) => {
          if (active) {
            setSession(newSession);
            setError("");
          }
        }
      );

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // NAČÍTANIE DÁT

  useEffect(() => {
    if (session?.user?.id) {
      loadJobs();
      loadExpenses();
    } else {
      setJobs([]);
      setExpenses([]);
    }
  }, [session?.user?.id]);

  async function loadJobs() {
    const { data, error } = await supabase
      .from("zakazky")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setError("Chyba načítania zákaziek: " + error.message);
      return;
    }

    setJobs(data || []);
  }

  async function loadExpenses() {
    const { data, error } = await supabase
      .from("vydavky")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setError("Chyba načítania výdavkov: " + error.message);
      return;
    }

    setExpenses(data || []);
  }

  // VÝDAVKY

  function resetExpenseForm() {
    setExpenseName("");
    setExpenseAmount("");
    setExpenseEditingId(null);
  }

  async function saveExpense(e) {
    e.preventDefault();

    if (
      !expenseName.trim() ||
      !Number.isFinite(Number(expenseAmount)) ||
      Number(expenseAmount) <= 0
    ) {
      setError("Vyplň názov výdavku a platnú sumu.");
      return;
    }

    setExpenseSaving(true);
    setError("");

    const record = {
      nazov: expenseName.trim(),
      suma: Number(expenseAmount),
      mesiac: Number(selectedMonth),
      rok: Number(selectedYear),
      user_id: session.user.id
    };

    let result;

    if (expenseEditingId !== null) {
      result = await supabase
        .from("vydavky")
        .update(record)
        .eq("id", expenseEditingId)
        .eq("user_id", session.user.id);
    } else {
      result = await supabase
        .from("vydavky")
        .insert(record);
    }

    setExpenseSaving(false);

    if (result.error) {
      setError(
        "Uloženie výdavku zlyhalo: " +
        result.error.message
      );
      return;
    }

    resetExpenseForm();
    await loadExpenses();
  }

  function editExpense(e) {
    setExpenseEditingId(e.id);
    setExpenseName(e.nazov);
    setExpenseAmount(String(e.suma));
    setSelectedMonth(Number(e.mesiac));
    setSelectedYear(Number(e.rok));

    setPage("expenses");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function deleteExpense(e) {
    if (!window.confirm(
      `Naozaj chceš vymazať výdavok ${e.nazov}?`
    )) {
      return;
    }

    const { error } = await supabase
      .from("vydavky")
      .delete()
      .eq("id", e.id)
      .eq("user_id", session.user.id);

    if (error) {
      setError("Vymazanie výdavku zlyhalo: " + error.message);
      return;
    }

    await loadExpenses();
  }

  // PRIHLÁSENIE A ODHLÁSENIE

  async function login(e) {
    e.preventDefault();
    setError("");

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) setError(error.message);
  }

  async function logout() {
    const { error } = await supabase.auth.signOut();
    if (error) setError(error.message);
  }

  // NÁHRADNÉ DIELY

  function updatePart(index, key, value) {
    setParts(old =>
      old.map((p, i) =>
        i === index ? { ...p, [key]: value } : p
      )
    );
  }

  // RESET FORMULÁRA ZÁKAZKY

  function resetForm() {
    setCustomer("");
    setPhone("");
    setCar("");
    setPlate("");
    setFault("");
    setParts([emptyPart()]);
    setHours("0");
    setMinutes("0");
    setOther("0");
    setStatus("Rozpracovaná");
    setEditingId(null);
  }

  function openNewJob() {
    resetForm();
    setError("");
    setPage("new");
  }

  // ÚPRAVA ZÁKAZKY

  function editJob(j) {
    setError("");
    setEditingId(j.id);

    setCustomer(j.zakaznik || "");
    setPhone(j.telefon || "");
    setCar(j.vozidlo || "");
    setPlate(j.spz || "");
    setFault(j.porucha || "");

    setParts(
      Array.isArray(j.diely) && j.diely.length
        ? j.diely.map(p => ({
            name: p.name || "",
            cost: String(p.cost ?? ""),
            qty: p.qty ?? 1,
            margin: p.margin ?? 20
          }))
        : [emptyPart()]
    );

    const workedHours = Number(j.odpracovane_hodiny || 0);
    const wholeHours = Math.floor(workedHours);

    const remainingMinutes = Math.round(
      (workedHours - wholeHours) * 60
    );

    setHours(String(wholeHours));
    setMinutes(String(remainingMinutes));
    setOther(String(j.ostatne_naklady ?? 0));
    setStatus(j.stav || "Rozpracovaná");

    setPage("new");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ULOŽENIE ZÁKAZKY

  async function saveJob(e) {
    e.preventDefault();

    if (!customer.trim() || !car.trim() || !plate.trim()) {
      setError("Vyplň meno zákazníka, vozidlo a ŠPZ.");
      return;
    }

    setSaving(true);
    setError("");

    const cleanParts = parts
      .filter(p => p.name.trim())
      .map(p => ({
        name: p.name.trim(),
        cost: Number(p.cost || 0),
        qty: Number(p.qty || 0),
        margin: Number(p.margin || 0)
      }));

    const record = {
      zakaznik: customer.trim(),
      telefon: phone,
      vozidlo: car,
      spz: plate.toUpperCase(),
      porucha: fault,
      diely: cleanParts,

      odpracovane_hodiny:
        Number(hours || 0) +
        Number(minutes || 0) / 60,

      nakup_diely: purchase,
      predaj_diely: sale,
      cena_prace: labor,
      ostatne_naklady: Number(other || 0),

      celkova_cena: total,
      zisk: profit,
      stav: status
    };

    let result;

    if (editingId !== null) {
      result = await supabase
        .from("zakazky")
        .update(record)
        .eq("id", editingId)
        .eq("user_id", session.user.id);
    } else {
      result = await supabase
        .from("zakazky")
        .insert({
          ...record,
          user_id: session.user.id,
          cislo: "AZ-" + Date.now().toString().slice(-8)
        });
    }

    setSaving(false);

    if (result.error) {
      setError("Uloženie zlyhalo: " + result.error.message);
      return;
    }

    resetForm();
    await loadJobs();

    setPage("jobs");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    resetForm();
    setError("");
    setPage("jobs");
  }

  // VYMAZANIE ZÁKAZKY

  async function deleteJob(j) {
    const confirmDelete = window.confirm(
      `Naozaj chceš vymazať zákazku ${j.cislo}?`
    );

    if (!confirmDelete) return;

    const { error } = await supabase
      .from("zakazky")
      .delete()
      .eq("id", j.id)
      .eq("user_id", session.user.id);

    if (error) {
      setError("Vymazanie zlyhalo: " + error.message);
      return;
    }

    await loadJobs();
  }

  // POMOCNÉ FUNKCIE

  const card = (label, value) => (
    <div className="stat">
      <small>{label}</small>
      <strong>{value}</strong>
    </div>
  );

  const filteredJobs = jobs.filter(j =>
    [j.cislo, j.zakaznik, j.vozidlo, j.spz]
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  if (loading) {
    return <div className="center">Načítavam...</div>;
  }

  if (!session) {
    return (
      <div className="login">
        <form className="login-box" onSubmit={login}>
          <h1>🔧 AUTOzóna Rožňava</h1>
          <p>MANAGER</p>
          <h2>Prihlásenie</h2>

          <label>E-mail</label>
          <input
            type="email"
            required
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="Tvoj e-mail"
          />

          <label>Heslo</label>
          <input
            type="password"
            required
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Tvoje heslo"
          />

          {error && <div className="error">{error}</div>}

          <button className="primary wide" type="submit">
            Prihlásiť sa
          </button>

          <small>Autozona Manager</small>
        </form>

        <Styles />
      </div>
    );
  }        {/* PREHĽAD */}

        {page === "dashboard" && (
          <>
            <h2>Prehľad servisu</h2>

            <div className="stats">
              {card("Počet zákaziek", jobs.length)}

              {card(
                "Tržby",
                money(jobs.reduce(
                  (s, j) => s + Number(j.celkova_cena || 0),
                  0
                ))
              )}

              {card(
                "Zisk z dielov",
                money(jobs.reduce(
                  (s, j) =>
                    s +
                    Number(j.predaj_diely || 0) -
                    Number(j.nakup_diely || 0),
                  0
                ))
              )}

              {card("Zisk zo zákaziek", money(totalJobsProfit))}
              {card("Všetky výdavky", money(totalExpenses))}

              {card(
                "PREVÁDZKOVÝ ZISK PO VÝDAVKOCH",
                money(operatingProfit)
              )}

              {card(
                "Výdavky tento mesiac",
                money(
                  expenses
                    .filter(e =>
                      Number(e.mesiac) === now.getMonth() + 1 &&
                      Number(e.rok) === now.getFullYear()
                    )
                    .reduce(
                      (s, e) => s + Number(e.suma || 0),
                      0
                    )
                )
              )}
            </div>

            <button className="primary" onClick={openNewJob}>
              + Vytvoriť zákazku
            </button>

            <button
              className="secondary"
              onClick={() => setPage("expenses")}
            >
              + Spravovať mesačné výdavky
            </button>

            <h3>Posledné zákazky</h3>

            {jobs.slice(0, 5).map(j => (
              <div className="job" key={j.id}>
                <b>{j.cislo} · {j.vozidlo}</b>
                <span>{j.zakaznik} · {j.spz}</span>
                <strong>{money(j.zisk)} zisk</strong>

                <div className="job-actions">
                  <button
                    type="button"
                    className="edit"
                    onClick={() => editJob(j)}
                  >
                    ✏️ Upraviť zákazku
                  </button>

                  <button
                    type="button"
                    className="delete"
                    onClick={() => deleteJob(j)}
                  >
                    🗑️ Vymazať zákazku
                  </button>
                </div>
              </div>
            ))}

            {!jobs.length && (
              <p>Zatiaľ nemáš žiadne zákazky.</p>
            )}
          </>
        )}

        {/* MESAČNÉ VÝDAVKY */}

        {page === "expenses" && (
          <>
            <h2>💶 Mesačné výdavky</h2>

            <section>
              <h3>Vybraný mesiac</h3>

              <div className="two">
                <div>
                  <label>Mesiac</label>

                  <select
                    value={selectedMonth}
                    onChange={e =>
                      setSelectedMonth(Number(e.target.value))
                    }
                  >
                    {months.map((m, i) => (
                      <option key={i} value={i + 1}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label>Rok</label>

                  <select
                    value={selectedYear}
                    onChange={e =>
                      setSelectedYear(Number(e.target.value))
                    }
                  >
                    {[
                      now.getFullYear() - 1,
                      now.getFullYear(),
                      now.getFullYear() + 1,
                      now.getFullYear() + 2
                    ].map(y => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="expense-total">
                <small>
                  Celkové výdavky – {months[selectedMonth - 1]} {selectedYear}
                </small>

                <strong>{money(monthlyExpenseTotal)}</strong>
              </div>
            </section>
          </>
        )}

        {/* NOVÁ ZÁKAZKA */}

        {page === "new" && (
          <form onSubmit={saveJob}>
            <h2>
              {editingId !== null
                ? "✏️ Upraviť zákazku"
                : "Nová zákazka"}
            </h2>

            {/* Tu pokračuje formulár zákazky */}
                        <section>
              <h3>1. Zákazník a vozidlo</h3>

              <label>Meno zákazníka *</label>
              <input
                required
                value={customer}
                onChange={e => setCustomer(e.target.value)}
              />

              <label>Telefón</label>
              <input
                value={phone}
                onChange={e => setPhone(e.target.value)}
              />

              <label>Značka a model *</label>
              <input
                required
                value={car}
                onChange={e => setCar(e.target.value)}
                placeholder="Škoda Octavia"
              />

              <label>ŠPZ *</label>
              <input
                required
                value={plate}
                onChange={e => setPlate(e.target.value)}
              />
            </section>

            <section>
              <h3>2. Porucha a oprava</h3>
              <textarea
                value={fault}
                onChange={e => setFault(e.target.value)}
              />
            </section>

            <section>
              <h3>3. Náhradné diely</h3>

              {parts.map((p, i) => (
                <div className="part" key={i}>
                  <label>Názov dielu</label>
                  <input
                    value={p.name}
                    onChange={e =>
                      updatePart(i, "name", e.target.value)
                    }
                  />

                  <div className="two">
                    <div>
                      <label>Nákupná cena (€)</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={p.cost}
                        onChange={e =>
                          updatePart(i, "cost", e.target.value)
                        }
                      />
                    </div>

                    <div>
                      <label>Počet kusov</label>
                      <input
                        type="number"
                        min="1"
                        value={p.qty}
                        onChange={e =>
                          updatePart(i, "qty", e.target.value)
                        }
                      />
                    </div>
                  </div>

                  <label>Marža</label>
                  <select
                    value={p.margin}
                    onChange={e =>
                      updatePart(i, "margin", e.target.value)
                    }
                  >
                    {[10, 20, 30, 40].map(v => (
                      <option key={v} value={v}>{v}%</option>
                    ))}
                  </select>

                  <p>
                    Predajná cena: <b>{money(
                      Number(p.cost || 0) *
                      Number(p.qty || 0) *
                      (1 + Number(p.margin || 0) / 100)
                    )}</b>
                  </p>

                  {parts.length > 1 && (
                    <button
                      type="button"
                      className="remove"
                      onClick={() =>
                        setParts(old =>
                          old.filter((_, k) => k !== i)
                        )
                      }
                    >
                      Odstrániť diel
                    </button>
                  )}
                </div>
              ))}

              <button
                type="button"
                className="secondary"
                onClick={() =>
                  setParts(old => [...old, emptyPart()])
                }
              >
                + Pridať ďalší diel
              </button>
            </section>

            <section>
              <h3>4. Odpracovaný čas</h3>

              <div className="two">
                <div>
                  <label>Hodiny</label>
                  <input
                    type="number"
                    min="0"
                    value={hours}
                    onChange={e => setHours(e.target.value)}
                  />
                </div>

                <div>
                  <label>Minúty</label>
                  <input
                    type="number"
                    min="0"
                    max="59"
                    value={minutes}
                    onChange={e => setMinutes(e.target.value)}
                  />
                </div>
              </div>

              <p>Hodinovka: <b>30 €/hod.</b></p>

              <label>Ostatné náklady (€)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={other}
                onChange={e => setOther(e.target.value)}
              />
            </section>

            <section>
              <h3>5. Stav zákazky</h3>

              <select
                value={status}
                onChange={e => setStatus(e.target.value)}
              >
                <option>Rozpracovaná</option>
                <option>Dokončená</option>
                <option>Zaplatená</option>
              </select>
            </section>

            <section className="summary">
              <h3>Finančný výsledok</h3>

              <p>Nákup dielov <b>{money(purchase)}</b></p>
              <p>Predaj dielov <b>{money(sale)}</b></p>
              <p>Práca <b>{money(labor)}</b></p>
              <p>Ostatné náklady <b>{money(other)}</b></p>

              <hr />

              <p>Celková cena <b>{money(total)}</b></p>
              <h2>Prevádzkový zisk: {money(profit)}</h2>
            </section>

            <button
              className="primary wide"
              type="submit"
              disabled={saving}
            >
              {saving
                ? "Ukladám..."
                : editingId !== null
                  ? "💾 Uložiť zmeny zákazky"
                  : "Uložiť zákazku do cloudu"}
            </button>

            {editingId !== null && (
              <button
                type="button"
                className="cancel wide"
                onClick={cancelEdit}
                disabled={saving}
              >
                Zrušiť úpravu
              </button>
            )}
          </form>
        )}

        {/* ZOZNAM ZÁKAZIEK */}

        {page === "jobs" && (
          <>
            <h2>Všetky zákazky</h2>

            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Hľadať zákazníka, auto alebo ŠPZ"
            />

            {filteredJobs.map(j => (
              <div className="job" key={j.id}>
                <b>{j.cislo} · {j.vozidlo}</b>
                <span>{j.zakaznik} · {j.spz}</span>

                <span>
                  {j.stav} · {new Date(j.created_at).toLocaleDateString("sk-SK")}
                </span>

                <strong>Cena: {money(j.celkova_cena)}</strong>
                <strong>Zisk: {money(j.zisk)}</strong>

                <button
                  className="edit"
                  onClick={() => editJob(j)}
                >
                  ✏️ Upraviť zákazku
                </button>

                <button
                  type="button"
                  className="delete"
                  onClick={() => deleteJob(j)}
                >
                  🗑️ Vymazať zákazku
                </button>

                <details>
                  <summary>Detail zákazky</summary>

                  <p>Telefón: {j.telefon}</p>
                  <p>Porucha: {j.porucha}</p>

                  <p>
                    Čas: {Number(j.odpracovane_hodiny || 0).toFixed(2)} hod.
                  </p>

                  {(j.diely || []).map((p, i) => (
                    <p key={i}>
                      {p.name}: {money(p.cost)} · Počet: {p.qty} · marža {p.margin}%
                    </p>
                  ))}
                </details>
              </div>
            ))}

            {!filteredJobs.length && (
              <p>Žiadne zákazky sa nenašli.</p>
            )}
          </>
        )}
      </main>

      <footer>Autozona Manager · EUR · Bez DPH</footer>

      <Styles />
    </div>
  );
}

function Styles() {
  return (
    <style>{`
      * { box-sizing:border-box; }

      body {
        margin:0;
        background:#f1f4f7;
        color:#172b3b;
        font-family:Arial,sans-serif;
      }

      header {
        background:#172b3b;
        color:white;
        padding:20px;
        display:flex;
        justify-content:space-between;
        align-items:center;
        gap:15px;
        flex-wrap:wrap;
      }

      header h1 { margin:0; letter-spacing:2px; }
      header small { color:#b9c9d5; }

      nav { display:flex; flex-wrap:wrap; gap:7px; }

      button {
        cursor:pointer;
        border:0;
        border-radius:7px;
        padding:11px 15px;
        font-weight:600;
      }

      button:disabled {
        opacity:.6;
        cursor:not-allowed;
      }

      nav button {
        background:#294253;
        color:white;
      }

      main {
        max-width:1050px;
        margin:auto;
        padding:25px 18px;
      }

      section {
        background:white;
        padding:20px;
        margin:17px 0;
        border-radius:10px;
      }

      label {
        display:block;
        font-size:13px;
        font-weight:600;
        margin:13px 0 6px;
      }

      input,textarea,select {
        width:100%;
        padding:12px;
        border:1px solid #ccd5dc;
        border-radius:7px;
        background:white;
        font-size:15px;
      }

      textarea { min-height:100px; }

      .two {
        display:grid;
        grid-template-columns:1fr 1fr;
        gap:14px;
      }

      .stats {
        display:grid;
        grid-template-columns:repeat(3,1fr);
        gap:13px;
        margin:20px 0;
      }

      .stat {
        background:white;
        padding:18px;
        border-radius:9px;
        display:flex;
        flex-direction:column;
        gap:10px;
      }

      .stat small { color:#687986; }
      .stat strong { font-size:20px; }

      .primary {
        background:#e2a43c;
        color:#172b3b;
        margin:8px 0;
      }

      .secondary {
        background:#e8eef2;
        color:#172b3b;
      }

      .wide {
        width:100%;
        padding:15px;
        font-size:16px;
      }

      .remove {
        background:#fce8e8;
        color:#a32b2b;
      }

      .edit {
        background:#e5edf5;
        color:#174b70;
        margin-top:7px;
      }

      .delete {
        background:#fce8e8;
        color:#b42323;
        margin-top:7px;
      }

      .cancel {
        background:#e8eef2;
        color:#172b3b;
        margin:8px 0;
      }

      .part,.job {
        background:white;
        border:1px solid #e1e7eb;
        padding:15px;
        margin:12px 0;
        border-radius:9px;
      }

      .job {
        display:flex;
        flex-direction:column;
        gap:8px;
      }

      .job-actions {
        display:flex;
        gap:8px;
        flex-wrap:wrap;
      }

      .summary { background:#e9f0f4; }

      .summary p {
        display:flex;
        justify-content:space-between;
        gap:10px;
      }

      .summary h2 { color:#176746; }

      .expense-total {
        background:#172b3b;
        color:white;
        border-radius:9px;
        padding:20px;
        margin-top:20px;
        display:flex;
        flex-direction:column;
        gap:10px;
      }

      .expense-total small { color:#c6d4df; }

      .expense-total strong {
        font-size:28px;
        color:#e2a43c;
      }

      .error {
        background:#fee9e9;
        color:#a12222;
        padding:12px;
        border-radius:7px;
        margin:12px 0;
        overflow-wrap:anywhere;
      }

      footer {
        text-align:center;
        padding:20px;
        color:#75838d;
        font-size:13px;
      }

      .login {
        min-height:100vh;
        display:grid;
        place-items:center;
        padding:20px;
        background:#172b3b;
      }

      .login-box {
        background:white;
        width:100%;
        max-width:400px;
        padding:30px;
        border-radius:14px;
        display:flex;
        flex-direction:column;
      }

      .login-box h1,.login-box>p {
        text-align:center;
      }

      .login-box>p,.login-box>small {
        color:#71808b;
      }

      .login-box>small {
        text-align:center;
        margin-top:20px;
      }

      .center {
        min-height:100vh;
        display:grid;
        place-items:center;
      }

      @media(max-width:700px) {
        header { align-items:flex-start; }

        nav { width:100%; }

        nav button {
          flex:1;
          font-size:12px;
          padding:10px 5px;
        }

        .stats {
          grid-template-columns:repeat(2,1fr);
        }

        .stat strong { font-size:16px; }

        .two {
          grid-template-columns:1fr;
          gap:0;
        }
      }
    `}</style>
  );
}
