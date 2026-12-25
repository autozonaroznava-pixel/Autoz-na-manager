
import React, { useState } from "react";

const money = n => Number(n || 0).toLocaleString("sk-SK", {
  style: "currency",
  currency: "EUR"
});

const emptyPart = () => ({
  name: "", cost: "", qty: 1, margin: 20
});

export default function App() {
  const [page, setPage] = useState("dashboard");
  const [jobs, setJobs] = useState([]);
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

  const purchase = parts.reduce(
    (s,p) => s + Number(p.cost || 0) * Number(p.qty || 0), 0
  );

  const sale = parts.reduce(
    (s,p) => s + Number(p.cost || 0) *
    Number(p.qty || 0) * (1 + Number(p.margin || 0) / 100), 0
  );

  const labor = (Number(hours || 0) +
    Number(minutes || 0) / 60) * 30;

  const total = sale + labor;
  const profit = total - purchase - Number(other || 0);

  const updatePart = (index, key, value) => {
    setParts(old => old.map((p,i) =>
      i === index ? {...p, [key]:value} : p
    ));
  };

  const saveJob = () => {
    if (!customer.trim() || !car.trim() || !plate.trim()) {
      alert("Vyplň meno zákazníka, vozidlo a ŠPZ.");
      return;
    }

    const job = {
      id: Date.now(),
      number: "AZ-" + String(jobs.length + 1).padStart(4,"0"),
      customer, phone, car, plate, fault,
      parts: parts.filter(p => p.name.trim()),
      labor, purchase, sale, total, profit,
      hours, minutes, other, status,
      date: new Date().toLocaleDateString("sk-SK")
    };

    setJobs(old => [...old, job]);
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
    setPage("jobs");
  };

  const nav = [
    ["dashboard","Prehľad","▦"],
    ["new","Nová zákazka","＋"],
    ["jobs","Zákazky","☷"]
  ];

  const card = (label,value) => (
    <div className="stat">
      <small>{label}</small>
      <strong>{value}</strong>
    </div>
  );

  return (
    <div className="app">
      <header>
        <div className="brand">
          <div className="brand-icon">🔧</div>
          <div>
            <h1>AUTOZONA</h1>
            <small>ROŽŇAVA · MANAGER</small>
          </div>
          <span className="vat">BEZ DPH</span>
        </div>

        <nav>
          {nav.map(([id,label,icon]) => (
            <button key={id}
              className={page === id ? "active" : ""}
              onClick={() => setPage(id)}>
              {icon} {label}
            </button>
          ))}
        </nav>
      </header>

      <main>
        {page === "dashboard" && <>
          <h2>Prehľad servisu</h2>
          <div className="stats">
            {card("Počet zákaziek",jobs.length)}
            {card("Tržby spolu",money(jobs.reduce((s,j)=>s+j.total,0)))}
            {card("Zisk z dielov",money(jobs.reduce((s,j)=>s+j.sale-j.purchase,0)))}
            {card("Zisk spolu",money(jobs.reduce((s,j)=>s+j.profit,0)))}
          </div>
          <button className="primary" onClick={()=>setPage("new")}>
            + Vytvoriť novú zákazku
          </button>
          <h3>Posledné zákazky</h3>
          {jobs.slice(-5).reverse().map(j=>(
            <div className="job" key={j.id}>
              <b>{j.number} · {j.car}</b>
              <span>{j.customer} · {j.plate}</span>
              <strong>{money(j.profit)} zisk</strong>
            </div>
          ))}
          {!jobs.length && <p className="empty">Zatiaľ nemáš žiadne zákazky.</p>}
        </>}

        {page === "new" && <>
          <h2>Nová zákazka</h2>
          <section>
            <h3>1. Zákazník a vozidlo</h3>
            <label>Meno zákazníka *</label>
            <input value={customer} onChange={e=>setCustomer(e.target.value)} placeholder="Meno a priezvisko"/>
            <label>Telefón</label>
            <input value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+421"/>
            <label>Značka a model *</label>
            <input value={car} onChange={e=>setCar(e.target.value)} placeholder="Škoda Octavia"/>
            <label>ŠPZ *</label>
            <input value={plate} onChange={e=>setPlate(e.target.value)} placeholder="RV123AB"/>
          </section>

          <section>
            <h3>2. Porucha a oprava</h3>
            <textarea value={fault} onChange={e=>setFault(e.target.value)} placeholder="Popis poruchy a opravy"/>
          </section>

          <section>
            <h3>3. Náhradné diely</h3>
            {parts.map((p,i)=>(
              <div className="part" key={i}>
                <label>Názov dielu</label>
                <input value={p.name} onChange={e=>updatePart(i,"name",e.target.value)} placeholder="Olejový filter"/>
                <div className="two">
                  <div>
                    <label>Nákupná cena (€)</label>
                    <input type="number" min="0" value={p.cost} onChange={e=>updatePart(i,"cost",e.target.value)}/>
                  </div>
                  <div>
                    <label>Počet kusov</label>
                    <input type="number" min="1" value={p.qty} onChange={e=>updatePart(i,"qty",e.target.value)}/>
                  </div>
                </div>
                <label>Marža</label>
                <select value={p.margin} onChange={e=>updatePart(i,"margin",e.target.value)}>
                  {[10,20,30,40].map(v=><option key={v} value={v}>{v} %</option>)}
                </select>
                <small>Predajná cena: {money(Number(p.cost||0)*Number(p.qty||1)*(1+Number(p.margin)/100))}</small>
                {parts.length>1 && <button className="remove" onClick={()=>setParts(old=>old.filter((_,k)=>k!==i))}>Odstrániť diel</button>}
              </div>
            ))}
            <button className="secondary" onClick={()=>setParts(old=>[...old,emptyPart()])}>+ Pridať ďalší diel</button>
          </section>

          <section>
            <h3>4. Odpracovaný čas</h3>
            <div className="two">
              <div>
                <label>Hodiny</label>
                <input type="number" min="0" value={hours} onChange={e=>setHours(e.target.value)}/>
              </div>
              <div>
                <label>Minúty</label>
                <input type="number" min="0" max="59" value={minutes} onChange={e=>setMinutes(e.target.value)}/>
              </div>
            </div>
            <p>Hodinová sadzba: <b>30 €/hod.</b></p>
            <label>Ostatné náklady (€)</label>
            <input type="number" min="0" value={other} onChange={e=>setOther(e.target.value)}/>
          </section>

          <section>
            <h3>5. Stav zákazky</h3>
            <select value={status} onChange={e=>setStatus(e.target.value)}>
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
            <hr/>
            <p>Celková cena <b>{money(total)}</b></p>
            <h2>Zisk: {money(profit)}</h2>
            <small>Orientačný zisk pred daňami a neuvedenými režijnými nákladmi.</small>
          </section>

          <button className="primary wide" onClick={saveJob}>Uložiť zákazku</button>
        </>}

        {page === "jobs" && <>
          <h2>Všetky zákazky</h2>
          <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Hľadať meno, auto alebo ŠPZ"/>
          {jobs.filter(j=>(j.customer+" "+j.car+" "+j.plate+" "+j.number).toLowerCase().includes(search.toLowerCase())).map(j=>(
            <div className="job" key={j.id}>
              <b>{j.number} · {j.car}</b>
              <span>{j.customer} · {j.plate}</span>
              <span>{j.date} · {j.status}</span>
              <strong>Cena: {money(j.total)} · Zisk: {money(j.profit)}</strong>
              <details>
                <summary>Detail zákazky</summary>
                <p>{j.fault}</p>
                <p>Čas: {j.hours} h {j.minutes} min</p>
                {j.parts.map((p,i)=><p key={i}>{p.name}: {money(p.cost)} · marža {p.margin}%</p>)}
              </details>
            </div>
          ))}
          {!jobs.length && <p className="empty">Zatiaľ žiadne zákazky.</p>}
        </>}
      </main>

      <footer>© Autozona Manager · Rožňava · EUR · Bez DPH</footer>
    </div>
  );
}
