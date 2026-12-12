/* IPO Signal Desk — SAMPLE DATASET.
   Every company, figure and timestamp below is fictional sample data for the prototype.
   No live values. Replace via the connectors described in docs/PRODUCT_BLUEPRINT.md. */
window.DATA = (() => {
  // F(value, sourceId, retrievedAt, status, extra)
  // status: verified | estimated | unofficial | stale | conflict | unavailable
  const F = (v, s, t, st = 'verified', x = {}) => ({ v, s, t, st, ...x });
  const NA = (why, need) => ({ v: null, s: null, t: null, st: 'unavailable', why, need });

  const ASOF = '2026-12-12 10:00'; // snapshot clock for the sample dataset (IST)

  const sources = {
    nse:  { name: 'NSE India', kind: 'Official exchange', url: 'https://www.nseindia.com/market-data/all-upcoming-issues-ipo' },
    bse:  { name: 'BSE India', kind: 'Official exchange', url: 'https://www.bseindia.com/publicissue.html' },
    sebi: { name: 'SEBI offer documents', kind: 'Regulator', url: 'https://www.sebi.gov.in/filings/public-issues.html' },
    rhp:  { name: 'Company RHP', kind: 'Offer document', url: 'https://www.sebi.gov.in/filings/public-issues.html' },
    chit: { name: 'Chittorgarh IPO dashboard', kind: 'Third-party aggregator', url: 'https://www.chittorgarh.com/ipo/ipo_dashboard.asp' },
    scr:  { name: 'Screener.in', kind: 'Third-party fundamentals', url: 'https://www.screener.in/' },
    ipp:  { name: 'IPO Premium', kind: 'Third-party GMP reports', url: 'https://www.ipopremium.in/' },
    reg:  { name: 'Registrar', kind: 'Official (allotment)', url: '' },
    calc: { name: 'IPO Signal Desk calculation', kind: 'Derived from cited inputs', url: '' },
    analyst: { name: 'Analyst note', kind: 'Interpretation', url: '' }
  };

  const ipos = [
    {
      id: 'aravali', name: 'Aravali Precision Components Ltd', short: 'Aravali Precision',
      sector: 'Auto components', board: 'Mainboard', exch: 'NSE, BSE',
      dates: { open: '2026-12-10', close: '2026-12-14', allot: '2026-12-15', refund: '2026-12-16', list: '2026-12-17' },
      band: F([412, 434], 'nse', '2026-12-04 18:05'),
      lot: F(34, 'nse', '2026-12-04 18:05'),
      size: F(1248, 'rhp', '2026-12-04 18:00'), fresh: F(650, 'rhp', '2026-12-04 18:00'), ofs: F(598, 'rhp', '2026-12-04 18:00'),
      split: F({ QIB: 50, NII: 15, Retail: 35 }, 'rhp', '2026-12-04 18:00'),
      anchor: F(374, 'bse', '2026-12-09 20:10'),
      mcap: F(5180, 'calc', '2026-12-04 18:30', 'estimated', { note: 'Post-issue shares × upper band' }),
      peerPE: F(31.0, 'scr', '2026-12-11 19:00', 'estimated', { note: 'Median of 4 listed peers named in RHP' }),
      lead: 'Sample Capital Advisors', registrar: 'Sample Registry Services',
      gmp: {
        now: F(62, 'ipp', '2026-12-12 09:40', 'unofficial'),
        alt: [{ s: 'chit', v: 58, t: '2026-12-12 08:15' }],
        hist: [['04 Dec', 40], ['06 Dec', 44], ['08 Dec', 48], ['09 Dec', 51], ['10 Dec', 55], ['11 Dec', 55], ['12 Dec', 62]]
      },
      sub: {
        asof: '2026-12-11 17:00', s: 'nse', label: 'Day 2 of 3',
        rows: [['QIB', 1.8], ['NII — big (bNII)', 7.1], ['NII — small (sNII)', 5.0], ['Retail', 3.1], ['Employee', 2.2]],
        total: 3.4, apps: 9.8
      },
      fin: {
        periods: ['FY24', 'FY25', 'FY26', 'H1 FY27'], s: 'rhp', t: '2026-12-04 18:00', ref: 'RHP, Restated financial information, pp. 284–301',
        rev: [1412, 1688, 2034, 1121], ebitda: [198, 247, 309, 176], pat: [88, 118, 152, 87],
        nw: [640, 752, 901, 986], debt: [512, 548, 590, 604], cfo: [121, 156, 214, 92]
      },
      evidence: {
        e1: ['RHP: Restated financials, pp. 284–301', 'rhp', '2026-12-04 18:00'],
        e2: ['RHP: Risk factor 4, customer concentration', 'rhp', '2026-12-04 18:00'],
        e3: ['RHP: Objects of the issue, ₹410 Cr debt repayment', 'rhp', '2026-12-04 18:00'],
        e4: ['NSE bid details, Day 2 close', 'nse', '2026-12-11 17:00'],
        e5: ['IPO Premium GMP log (unofficial)', 'ipp', '2026-12-12 09:40'],
        e6: ['Screener peer set, P/E median', 'scr', '2026-12-11 19:00'],
        e7: ['RHP: Related-party transactions, p. 352', 'rhp', '2026-12-04 18:00']
      },
      summary: {
        strengths: [
          ['Revenue grew about 20% a year from FY24 to FY26 with stable EBITDA margins near 15%.', ['e1']],
          ['Operating cash flow covered 69% of EBITDA in FY26, better than the prior two years.', ['e1']],
          ['Over half the issue is fresh capital; ₹410 Cr is earmarked to repay debt.', ['e3']]
        ],
        risks: [
          ['Top five customers were 61% of FY26 revenue; losing one would hurt materially.', ['e2']],
          ['Priced at about 34× FY26 earnings versus a peer median near 31×.', ['e6', 'e1']],
          ['PAT margin of 7.5% is thin for the sector and sensitive to steel prices.', ['e1']]
        ],
        changes: [
          ['GMP moved from ₹55 to ₹62 overnight (unofficial, single source).', ['e5']],
          ['Day 2 total subscription reached 3.4×; QIB book still below 2×.', ['e4']]
        ],
        questions: [
          ['How much of FY27 order book is contracted rather than indicative?', ['e2']],
          ['Why did related-party purchases rise 38% in H1 FY27?', ['e7']]
        ]
      }
    },
    {
      id: 'kaveri', name: 'Kaveri Agro Foods Ltd', short: 'Kaveri Agro Foods',
      sector: 'Packaged foods', board: 'Mainboard', exch: 'NSE, BSE',
      dates: { open: '2026-12-11', close: '2026-12-15', allot: '2026-12-16', refund: '2026-12-17', list: '2026-12-18' },
      band: F([188, 198], 'bse', '2026-12-07 19:20'),
      lot: F(75, 'bse', '2026-12-07 19:20'),
      size: F(540, 'rhp', '2026-12-07 19:00'), fresh: F(540, 'rhp', '2026-12-07 19:00'), ofs: F(0, 'rhp', '2026-12-07 19:00'),
      split: F({ QIB: 50, NII: 15, Retail: 35 }, 'rhp', '2026-12-07 19:00'),
      anchor: F(162, 'bse', '2026-12-10 20:40'),
      mcap: F(2060, 'calc', '2026-12-07 19:30', 'estimated', { note: 'Post-issue shares × upper band' }),
      peerPE: F(42.0, 'scr', '2026-12-11 19:00', 'estimated', { note: 'Median of 3 listed peers named in RHP' }),
      lead: 'Sample Securities', registrar: 'Sample Registry Services',
      gmp: {
        now: F(9, 'ipp', '2026-12-12 09:10', 'conflict'),
        alt: [{ s: 'chit', v: 14, t: '2026-12-12 08:40' }],
        hist: [['07 Dec', 18], ['08 Dec', 16], ['09 Dec', 15], ['10 Dec', 12], ['11 Dec', 11], ['12 Dec', 9]]
      },
      sub: {
        asof: '2026-12-11 17:00', s: 'bse', label: 'Day 1 of 3',
        rows: [['QIB', 0.4], ['NII — big (bNII)', 0.7], ['NII — small (sNII)', 1.1], ['Retail', 1.2], ['Employee', 0.6]],
        total: 0.9, apps: 2.1
      },
      fin: {
        periods: ['FY24', 'FY25', 'FY26', 'H1 FY27'], s: 'rhp', t: '2026-12-07 19:00', ref: 'RHP, Restated financial information, pp. 241–262',
        rev: [812, 905, 968, 471], ebitda: [71, 80, 77, 36], pat: [22, 26, 19, 8],
        nw: [310, 336, 355, 362], debt: [402, 438, 471, 486], cfo: [18, -12, 31, -6]
      },
      evidence: {
        e1: ['RHP: Restated financials, pp. 241–262', 'rhp', '2026-12-07 19:00'],
        e2: ['RHP: Objects of the issue, working capital ₹310 Cr', 'rhp', '2026-12-07 19:00'],
        e3: ['BSE bid details, Day 1 close', 'bse', '2026-12-11 17:00'],
        e4: ['IPO Premium GMP log (unofficial)', 'ipp', '2026-12-12 09:10'],
        e5: ['Chittorgarh GMP table (unofficial)', 'chit', '2026-12-12 08:40'],
        e6: ['Screener peer set, P/E median', 'scr', '2026-12-11 19:00'],
        e7: ['RHP: Risk factor 2, negative operating cash flow in FY25', 'rhp', '2026-12-07 19:00']
      },
      summary: {
        strengths: [
          ['Entire issue is fresh capital; no promoter selling.', ['e2']],
          ['Retail book filled 1.2× on Day 1.', ['e3']]
        ],
        risks: [
          ['FY26 profit fell 27% while revenue grew 7%; margins compressed to about 2%.', ['e1']],
          ['Operating cash flow was negative in FY25 and H1 FY27.', ['e7', 'e1']],
          ['Debt is about 1.3× net worth before the issue.', ['e1']],
          ['Priced above 100× FY26 earnings against a peer median near 42×.', ['e6']]
        ],
        changes: [
          ['GMP reports disagree: ₹9 on IPO Premium vs ₹14 on Chittorgarh. Flagged as conflict.', ['e4', 'e5']],
          ['GMP has drifted down for five sessions.', ['e4']]
        ],
        questions: [
          ['Will working-capital funding fix the cash-flow gap, or fund more inventory?', ['e2']],
          ['What drove the FY26 margin drop: input costs or pricing?', ['e1']]
        ]
      }
    },
    {
      id: 'meridian', name: 'Meridian Hospitals Ltd', short: 'Meridian Hospitals',
      sector: 'Healthcare services', board: 'Mainboard', exch: 'NSE, BSE',
      dates: { open: '2026-12-16', close: '2026-12-18', allot: '2026-12-21', refund: '2026-12-22', list: '2026-12-23' },
      band: NA('Price band not yet announced', 'Exchange notice or price-band advertisement, usually 2 working days before opening'),
      lot: NA('Set with the price band', 'Exchange notice'),
      size: F(2100, 'rhp', '2026-12-09 21:00', 'estimated', { note: 'Indicative: ₹1,200 Cr fresh plus OFS of 1.9 Cr shares at an assumed price' }),
      fresh: F(1200, 'rhp', '2026-12-09 21:00'), ofs: F(900, 'rhp', '2026-12-09 21:00', 'estimated'),
      split: F({ QIB: 50, NII: 15, Retail: 35 }, 'rhp', '2026-12-09 21:00'),
      anchor: NA('Anchor book opens one working day before the issue', 'Exchange anchor allocation notice'),
      mcap: NA('Needs price band', 'Price band'),
      peerPE: F(58.0, 'scr', '2026-12-11 19:00', 'estimated', { note: 'Median of 5 listed hospital chains' }),
      lead: 'Sample Capital Advisors, Sample Securities', registrar: 'Sample Registry Services',
      gmp: { now: NA('No GMP reported before the price band', 'A GMP report from a permitted source'), alt: [], hist: [] },
      sub: null,
      fin: {
        periods: ['FY24', 'FY25', 'FY26', 'H1 FY27'], s: 'rhp', t: '2026-12-09 21:00', ref: 'RHP, Restated financial information, pp. 310–334',
        rev: [1980, 2310, 2745, 1502], ebitda: [402, 486, 590, 331], pat: [141, 176, 228, 128],
        nw: [1640, 1812, 2040, 2170], debt: [820, 760, 690, 655], cfo: [330, 402, 498, 254]
      },
      evidence: {
        e1: ['RHP: Restated financials, pp. 310–334', 'rhp', '2026-12-09 21:00'],
        e2: ['RHP: Business, bed capacity and occupancy, p. 188', 'rhp', '2026-12-09 21:00'],
        e3: ['RHP: Objects of the issue, new 400-bed hospital', 'rhp', '2026-12-09 21:00'],
        e4: ['Screener peer set, P/E median', 'scr', '2026-12-11 19:00']
      },
      summary: {
        strengths: [
          ['Revenue grew about 18% a year with EBITDA margin above 21%.', ['e1']],
          ['Debt has fallen three years running; debt to net worth about 0.3×.', ['e1']]
        ],
        risks: [
          ['Over 40% of revenue from two flagship hospitals in one city.', ['e2']],
          ['Fresh capital funds a greenfield hospital that will take years to mature.', ['e3']]
        ],
        changes: [['RHP filed on 9 Dec; price band still awaited.', ['e1']]],
        questions: [
          ['Valuation cannot be assessed until the price band is announced.', ['e4']],
          ['What is occupancy at the newest two hospitals?', ['e2']]
        ]
      }
    },
    {
      id: 'northstar', name: 'Northstar Fintech Services Ltd', short: 'Northstar Fintech',
      sector: 'Payments and lending tech', board: 'Mainboard', exch: 'NSE, BSE',
      dates: { open: '2026-12-17', close: '2026-12-21', allot: '2026-12-22', refund: '2026-12-23', list: '2026-12-24' },
      band: F([305, 321], 'nse', '2026-12-11 20:30'),
      lot: F(46, 'nse', '2026-12-11 20:30'),
      size: F(3350, 'rhp', '2026-12-11 20:00'), fresh: F(750, 'rhp', '2026-12-11 20:00'), ofs: F(2600, 'rhp', '2026-12-11 20:00'),
      split: F({ QIB: 75, NII: 15, Retail: 10 }, 'rhp', '2026-12-11 20:00'),
      anchor: NA('Anchor book on 16 Dec', 'Exchange anchor allocation notice'),
      mcap: F(14200, 'calc', '2026-12-11 20:45', 'estimated', { note: 'Post-issue shares × upper band' }),
      peerPE: F(49.0, 'scr', '2026-12-11 19:00', 'estimated', { note: 'Median of 3 listed fintech peers' }),
      lead: 'Sample Securities, Sample Capital Advisors', registrar: 'Sample Registry Services',
      gmp: {
        now: F(18, 'ipp', '2026-12-12 08:30', 'unofficial'),
        alt: [{ s: 'chit', v: 20, t: '2026-12-12 08:05' }],
        hist: [['11 Dec', 25], ['12 Dec', 18]]
      },
      sub: null,
      fin: {
        periods: ['FY24', 'FY25', 'FY26', 'H1 FY27'], s: 'rhp', t: '2026-12-11 20:00', ref: 'RHP, Restated financial information, pp. 402–431',
        rev: [1120, 1480, 1910, 1060], ebitda: [168, 266, 401, 238], pat: [61, 132, 241, 141],
        nw: [1450, 1590, 1840, 1985], debt: [95, 80, 60, 55], cfo: [140, 210, 318, 160]
      },
      evidence: {
        e1: ['RHP: Restated financials, pp. 402–431', 'rhp', '2026-12-11 20:00'],
        e2: ['RHP: Offer structure, OFS by early investors', 'rhp', '2026-12-11 20:00'],
        e3: ['RHP: Regulatory risk, payment aggregator licence', 'rhp', '2026-12-11 20:00'],
        e4: ['Screener peer set, P/E median', 'scr', '2026-12-11 19:00'],
        e5: ['IPO Premium GMP log (unofficial)', 'ipp', '2026-12-12 08:30']
      },
      summary: {
        strengths: [
          ['Profit almost quadrupled from FY24 to FY26; near debt-free.', ['e1']],
          ['Cash conversion strong: CFO about 79% of EBITDA in FY26.', ['e1']]
        ],
        risks: [
          ['78% of the issue is an offer for sale; little money goes to the company.', ['e2']],
          ['About 59× FY26 earnings against a peer median near 49×.', ['e4']],
          ['Business depends on regulatory licences that can change.', ['e3']]
        ],
        changes: [['Price band announced on 11 Dec: ₹305–321.', ['e1']], ['GMP fell from ₹25 to ₹18 in its first day of reports.', ['e5']]],
        questions: [['How much of growth came from lending partnerships carrying credit risk?', ['e1']]]
      }
    },
    {
      id: 'tanvi', name: 'Tanvi Textiles Ltd', short: 'Tanvi Textiles',
      sector: 'Technical textiles', board: 'SME (NSE Emerge)', exch: 'NSE Emerge',
      dates: { open: '2026-12-09', close: '2026-12-11', allot: '2026-12-14', refund: '2026-12-15', list: '2026-12-16' },
      band: F([72, 76], 'nse', '2026-12-03 17:30'),
      lot: F(1600, 'nse', '2026-12-03 17:30'),
      size: F(42.6, 'rhp', '2026-12-03 17:00'), fresh: F(36.2, 'rhp', '2026-12-03 17:00'), ofs: F(6.4, 'rhp', '2026-12-03 17:00'),
      split: F({ QIB: 30, NII: 20, Retail: 50 }, 'rhp', '2026-12-03 17:00'),
      anchor: F(12.1, 'nse', '2026-12-08 19:00'),
      mcap: F(152, 'calc', '2026-12-03 17:45', 'estimated', { note: 'Post-issue shares × upper band' }),
      peerPE: F(18.0, 'scr', '2026-12-11 19:00', 'estimated', { note: 'Two listed peers only; thin comparison' }),
      lead: 'Sample SME Capital', registrar: 'Sample Registry Services',
      gmp: {
        now: F(31, 'ipp', '2026-12-10 18:00', 'stale'),
        alt: [],
        hist: [['04 Dec', 12], ['06 Dec', 18], ['08 Dec', 26], ['10 Dec', 31]]
      },
      sub: {
        asof: '2026-12-11 17:30', s: 'nse', label: 'Final',
        rows: [['QIB', 96.0], ['NII', 310.4], ['Individual (retail)', 176.2]],
        total: 182.0, apps: 1.6
      },
      fin: {
        periods: ['FY24', 'FY25', 'FY26', 'H1 FY27'], s: 'rhp', t: '2026-12-03 17:00', ref: 'Prospectus, Restated financials, pp. 140–158',
        rev: [96, 118, 142, 79], ebitda: [13, 17, 22, 12], pat: [5.1, 7.4, 10.2, 5.8],
        nw: [28, 35, 45, 64], debt: [31, 34, 36, 33], cfo: [3.2, 6.8, 8.1, 2.4]
      },
      evidence: {
        e1: ['Prospectus: Restated financials, pp. 140–158', 'rhp', '2026-12-03 17:00'],
        e2: ['NSE Emerge final bid details', 'nse', '2026-12-11 17:30'],
        e3: ['IPO Premium GMP log (unofficial, last update 10 Dec)', 'ipp', '2026-12-10 18:00'],
        e4: ['Prospectus: pre-IPO placement, Sep 2026', 'rhp', '2026-12-03 17:00']
      },
      summary: {
        strengths: [['Revenue CAGR about 22% with improving margins.', ['e1']], ['Final subscription 182×.', ['e2']]],
        risks: [
          ['SME listings trade thinly; GMP for SME issues is especially unreliable.', ['e3']],
          ['Net worth jumped in H1 FY27 from a pre-IPO placement, not earnings.', ['e4']]
        ],
        changes: [['GMP has not been updated since 10 Dec 18:00; marked stale.', ['e3']]],
        questions: [['Allotment status due 14 Dec from the registrar.', ['e2']]]
      }
    },
    {
      id: 'sahyadri', name: 'Sahyadri Renewables Ltd', short: 'Sahyadri Renewables',
      sector: 'Renewable power', board: 'Mainboard', exch: 'NSE, BSE',
      dates: { open: '2026-12-01', close: '2026-12-03', allot: '2026-12-04', refund: '2026-12-07', list: '2026-12-08' },
      band: F([252, 265], 'nse', '2026-11-26 18:00'),
      lot: F(56, 'nse', '2026-11-26 18:00'),
      size: F(1580, 'rhp', '2026-11-26 17:00'), fresh: F(1200, 'rhp', '2026-11-26 17:00'), ofs: F(380, 'rhp', '2026-11-26 17:00'),
      split: F({ QIB: 50, NII: 15, Retail: 35 }, 'rhp', '2026-11-26 17:00'),
      anchor: F(474, 'bse', '2026-11-30 20:00'),
      mcap: F(6900, 'calc', '2026-11-26 18:30', 'estimated', { note: 'Post-issue shares × upper band' }),
      peerPE: F(52.0, 'scr', '2026-12-11 19:00', 'estimated'),
      lead: 'Sample Capital Advisors', registrar: 'Sample Registry Services',
      listing: { price: F(301, 'nse', '2026-12-08 10:00'), last: F(289, 'nse', '2026-12-11 15:30') },
      gmp: {
        now: F(48, 'ipp', '2026-12-07 20:00', 'unofficial', { note: 'Last report before listing' }),
        alt: [{ s: 'chit', v: 45, t: '2026-12-07 19:00' }],
        hist: [['26 Nov', 30], ['28 Nov', 36], ['01 Dec', 41], ['03 Dec', 52], ['05 Dec', 50], ['07 Dec', 48]]
      },
      sub: {
        asof: '2026-12-03 17:30', s: 'nse', label: 'Final',
        rows: [['QIB', 64.2], ['NII — big (bNII)', 41.0], ['NII — small (sNII)', 32.3], ['Retail', 11.6], ['Employee', 6.9]],
        total: 34.8, apps: 41.2
      },
      fin: {
        periods: ['FY24', 'FY25', 'FY26', 'H1 FY27'], s: 'rhp', t: '2026-11-26 17:00', ref: 'RHP, Restated financial information, pp. 296–320',
        rev: [610, 742, 930, 520], ebitda: [220, 281, 362, 205], pat: [62, 84, 117, 66],
        nw: [780, 870, 990, 1060], debt: [1650, 1820, 2040, 2110], cfo: [190, 240, 310, 170]
      },
      evidence: {
        e1: ['RHP: Restated financials, pp. 296–320', 'rhp', '2026-11-26 17:00'],
        e2: ['NSE listing-day price', 'nse', '2026-12-08 10:00'],
        e3: ['NSE final bid details', 'nse', '2026-12-03 17:30']
      },
      summary: {
        strengths: [['Listed at ₹301, 13.6% above the issue price.', ['e2']], ['Long-term power purchase agreements cover most capacity.', ['e1']]],
        risks: [['Debt about 2× net worth; returns sensitive to interest rates.', ['e1']], ['Last GMP implied ₹313; listing came in 3.8% lower.', ['e2']]],
        changes: [['Closed at ₹289 on 11 Dec, below the listing price.', ['e2']]],
        questions: [['How will fresh capital change leverage over two years?', ['e1']]]
      }
    }
  ];

  // GMP vs actual listing for past (fictional) issues — used for the track record panel.
  const track = [
    ['Sahyadri Renewables', 'Mainboard', 265, 48, 301],
    ['Konark Electricals', 'Mainboard', 410, 95, 512],
    ['Brightline Pharma', 'Mainboard', 540, 22, 596],
    ['Utkal Cement', 'Mainboard', 180, 15, 171],
    ['Veda Learning', 'Mainboard', 92, 0, 88],
    ['Coastal Logistics', 'SME', 120, 38, 131],
    ['Pinewood Packaging', 'SME', 64, 30, 71]
  ];

  const changes = [
    ['aravali', 'gmp', 'GMP moved ₹55 → ₹62', 'IPO Premium · unofficial', '2026-12-12 09:40'],
    ['kaveri', 'conflict', 'GMP sources disagree: ₹9 vs ₹14', 'IPO Premium, Chittorgarh', '2026-12-12 09:10'],
    ['aravali', 'sub', 'Day 2 subscription 3.4× (retail 3.1×)', 'NSE', '2026-12-11 17:00'],
    ['northstar', 'data', 'Price band announced ₹305–321, lot 46', 'NSE', '2026-12-11 20:30'],
    ['tanvi', 'stale', 'GMP not updated since 10 Dec; marked stale', 'IPO Premium', '2026-12-12 06:00'],
    ['tanvi', 'sub', 'Final subscription 182×', 'NSE Emerge', '2026-12-11 17:30'],
    ['meridian', 'data', 'RHP filed; price band awaited', 'SEBI', '2026-12-09 21:00']
  ];

  const connectors = [
    { id: 'nse', name: 'NSE India', provides: 'Issue details, bid/subscription data, listing price', access: 'Official public pages. Automated access restricted by site terms; production should use NSE data products or a licensed vendor.', status: 'review', refresh: '15 min in bidding hours', last: '2026-12-12 09:55', ok: 96 },
    { id: 'bse', name: 'BSE India', provides: 'Issue details, bid data, anchor allocation', access: 'Official public pages. Licensed feed recommended for production.', status: 'review', refresh: '15 min in bidding hours', last: '2026-12-12 09:52', ok: 98 },
    { id: 'sebi', name: 'SEBI offer documents', provides: 'DRHP / RHP PDFs', access: 'Public filings. Download and cite page numbers.', status: 'ok', refresh: 'Daily, 20:00', last: '2026-12-11 20:00', ok: 100 },
    { id: 'chit', name: 'Chittorgarh', provides: 'Calendar, GMP table, subscription summary', access: 'Terms review pending. Not integrated; analysts enter values with a citation.', status: 'manual', refresh: 'Manual', last: '2026-12-12 08:40', ok: null },
    { id: 'ipp', name: 'IPO Premium', provides: 'GMP and kostak reports', access: 'Terms review pending. Not integrated; analysts enter values with a citation.', status: 'manual', refresh: 'Manual', last: '2026-12-12 09:40', ok: null },
    { id: 'scr', name: 'Screener.in', provides: 'Peer financials and valuation multiples', access: 'Terms review pending. Redistribution likely needs a licence; not integrated.', status: 'blocked', refresh: 'Not scheduled', last: '2026-12-11 19:00', ok: null },
    { id: 'reg', name: 'Registrars', provides: 'Allotment status', access: 'Link out only; users check with their own PAN on the registrar site.', status: 'ok', refresh: 'Link out', last: '—', ok: null },
    { id: 'wa', name: 'WhatsApp Business Platform', provides: 'Daily briefing delivery and status callbacks', access: 'Needs a Meta business account or an authorised BSP, an approved template and a verified sender number.', status: 'off', refresh: 'User-scheduled', last: '—', ok: null }
  ];

  const failures = [
    { id: 'j1', job: 'nse.subscription.poll', ipo: 'kaveri', at: '2026-12-12 09:45', err: 'HTTP 403 from source: automated access refused', tries: 3, next: 'Paused until licensed feed' },
    { id: 'j2', job: 'manual.gmp.ipp', ipo: 'tanvi', at: '2026-12-12 06:00', err: 'No new record in 36 h; value marked stale', tries: 1, next: 'Awaiting analyst entry' },
    { id: 'j3', job: 'scr.peers.refresh', ipo: 'meridian', at: '2026-12-11 19:05', err: 'Connector disabled: licence not confirmed', tries: 0, next: 'Blocked' }
  ];

  const deliveries = [
    ['2026-12-12 08:00', 'Daily briefing', 'read'],
    ['2026-12-11 08:00', 'Daily briefing', 'delivered'],
    ['2026-12-10 08:00', 'Daily briefing', 'read'],
    ['2026-12-09 08:00', 'Daily briefing', 'failed', 'Template paused by provider; retried 08:15, delivered'],
    ['2026-12-08 08:00', 'Daily briefing', 'read']
  ];

  return { ASOF, F, sources, ipos, track, changes, connectors, failures, deliveries };
})();
