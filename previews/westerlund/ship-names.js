// Each ship has a name of its own. Pure: the name follows from the seed of the world, the number of the ship and its faction, so nothing is saved, no dice of the world is thrown, and old games have names too. Tests: names.test.mjs
//   called(seed, id, f, sov)   the name. No two styles share one in the same world.
//                              sov: a Sovereign. Two numbers of one faction never get one name, so two living ships never share one. A ship that changes hands gets a name in the style of its new people
//   named(w, id)               the name of a ship of the world: the one that somebody gave it, else called(). A ship of the player keeps the name of the people it came from
//   token(w, id, f)            a ship as a short text for a save, with the name that somebody gave it: it can still be named when the ship is gone. said(w, token) reads it
//   styleOf(w, S, f), given(S) in whose style it is named when it flies for f, and the name that somebody gave it, or null
//   sort(S)                    the second line: the class of the hull, and its work
//   SAID, FIRST, LAST          the lists. all(f): each name of a style, before the numbers begin
import { HULLS, NAMES } from './intel-data.js';
const L = (t) => t.split(',').map((q) => q.trim());
export const EACH = 3;                                                    // sample: of the first numbers each third one takes a name from SAID, so the ships of the first days have the names that people know
const PLAIN = new Set(['Convoy', 'Salvager', 'Charter']);                  // words for a job in S.name, no names. space.js reads them, so they stay in the save
const TAKEN = new Set(['Second Shift']);                                  // the first ship of the player
// names that stand for themselves. Those of the hulls and drawings of a faction are here too, but not that of its Sovereign: only the Sovereign has it
export const SAID = {
  gfd: L('Standard Bearer, Emissary, Magistrate, Bailiff, Lictor, Praetorian, Proclamation, Lord Justice, Master of Ordnance, High Steward, Quaestor, Castellan, Grand Marshal, Lord Admiral, Grand Chancellor, Ultimatum, Cavalier, Legionary, Cadet Corps, Equerry, Envoy, Assay, Mintmaster, Ostler, Usher, Pikeman, Halberdier, Yeoman, Herald, Chamberlain, Exchequer, Centurion, Viceroy, Seneschal, High Constable, Crown Marshal, Lord Chamberlain, Master of Rolls'),
  exu: L('Hellas Planitia, Tranquility, Syrtis Major, Baikonur, Amazonis Planitia, Mare Imbrium, Arsia Mons, Arcadia Planitia, Aldrin Cycler, Argyre Planitia, Tharsis, Canaveral, Picket 14, Cutter 7, Sapper 12, Bosun, Quartermaster, Surveyor 40, Torpedo Group 6, Pattern 9 Quarry, Pattern 9 Assault, Monitor 44, Monitor 31, Kourou, Chryse Planitia, Constructor 6, Acidalia Planitia, Isidis Planitia, Mare Crisium, Mare Serenitatis, Olympus Mons, Mare Vaporum, Mare Nectaris, Pavonis Mons, Ascraeus Mons, Mare Orientale, Vandenberg, Tanegashima, Plesetsk, Wallops, Woomera, Jiuquan, Sriharikota, Gale Crater, Jezero'),
  jsn: L('Io, Thebe, Ganymede, Aitne, Iocaste, Amalthea, Callisto, Taygete, Ananke, Eukelade, Kalyke, Kallichore, Lysithea, Autonoe, Hegemone, Themisto, Praxidike, Megaclite, Isonoe, Carpo, Elara, Dia, Ersa, Sinope, Hermippe, Arche, Mneme, Leda, Kore, Carme, Adrastea, Pasithee, Helike, Herse, Erinome, Philophrosyne, Eirene, Euporie, Pandia'),
  nmb: L('Hafnium, Niobium, Ruthenium, Tantalum, Thorium, Zirconium, Spinel, Lanthanum, Antimony, Palladium, Scandium, Rhenium, Vanadium, Thallium, Selenium, Cerium, Bismuth, Beryl, Lodestone, Cobalt, Corundum, Gallium, Indium, Molybdenum, Platinum, Rhodium, Titanium, Tungsten, Onyx, Agate, Flint, Manganese, Chromium, Nickel, Yttrium, Cadmium, Tellurium, Strontium, Barium, Rubidium, Cesium, Garnet, Topaz, Pyrite, Barite, Chromite'),
  spc: L('Visby, Tyre, Valparaiso, Bukhara, Rotterdam, Ragusa, Hormuz, Muscat, Aleppo, Riga, Genoa, Cadiz, Antwerp, Palmyra, Smyrna, Trebizond, Malacca, Canton, Surat, Kashgar, Petra, Nishapur, Aden, Venice, Lisbon, Calicut, Hamburg, Lubeck, Damascus, Kaffa, Bora, Etesian, Khamsin, Harmattan, Solano, Tramontane, Zephyr, Ostro, Levanter, Mistral, Libeccio, Pampero, Zonda, Gregale, Sirocco, Simoom, Shamal, Meltemi'),
  mma: L('Postulant, Votary, Litany, Benediction, Apostle, Confessor, Canticle, Antiphon, Vespers, Tithe, Reliquary, Catechism, Congregation, Proselyte, Commandment, Supplicant, Thurifer, Gleaner, Mendicant, Novice, Pilgrim, Penitent, Flagellant, Oblates, Almoner, Unction, Ossuary, Viaticum, Matriarch, Abbess, Genetrix, Matins, Acolyte, Deacon, Subdeacon, Lector, Presbyter, Prelate, Primate, Abbot, Prior, Cantor'),
  cng: L('Division, Casting Vote, Amendment, Statute, Resolution, Motion, Censure, Cloture, Mediation, Arbitration, Ratification, Adjournment, Joint Session, Convocation, Legislature, Assembly, Veto, Prorogation, Delegate, Legation, Estimates, Appropriation, Clerk, Recorder, Proxy, Teller, Deputies, Electors, Petition, Memorial, Commissioner, Dissent, Speaker, Convener, Treasurer, Ordinance, Subpoena, Charter, Enactment, Remonstrance'),
  uic: L('Leavitt, Huygens, Linnaeus, Rutherford, Newton, Aristarchus, Eratosthenes, Boyle, Euler, Michelson, Kepler, Halley, Pasteur, Semmelweis, Herschel, Humboldt, Agricola, Steno, Hooke, Hipparchus, Cavendish, Somerville, Banneker, Torricelli, Mitchell, Wegener, Lyell, Gauss, Faraday, Avicenna, Lavoisier, Maxwell, Noether, Meitner, Franklin, Payne, Brunel, Ptolemy, Cassini, Hypatia, Darwin, Alhazen, Turing, Babbage, Volta, Kelvin, Joule, Carnot, Fourier, Laplace, Lagrange'),
  asi: L('Best Response, Interference Term, Dominant Strategy, Expected Value, Instrumental Convergence, Unit Impulse, Local Minimum, Prior Probability, Gradient Descent, Constraint, Flow Network, Exhaustive Search, Backward Induction, Zero Vector, Hidden Variable, Minimax Regret, Markov Chain, Acquisition Function, Information Asymmetry, Set Cover, Loss Function, Boundary Condition, Simplex Method, Eigenvalue, Convex Hull, Bellman Equation, Nash Equilibrium, Pareto Frontier, Bayes Factor, Fisher Metric, Laplacian, Jacobian, Hessian, Dual Problem, Primal Bound, Saddle Point, Markov Blanket, Shannon Entropy, Kalman Filter, Viterbi Path, Optimal Stopping, Regret Bound'),
  pir: L('Blackwater, Redwake, Ironhook, Deadlight, Leeward, Windward, Reefrunner, Nightfall, Ashwake, Coldwater, Darkhull, Stormglass, Crosswind, Hardtack, Driftwood, Slipknot, Greyhound, Jackdaw, Cormorant, Petrel, Osprey, Kestrel, Harrier, Goshawk, Peregrine, Albatross, Shearwater, Fulmar, Skua, Gannet, Corsair, Privateer, Black Pennant, Free Lance, Rover, Raider, Outrider, Marauder, Scavenger, Wrecker, Smuggler, Cutwater'),
};
// all other names: a word from FIRST, then one from LAST. Each pair follows the faction naming rule
export const FIRST = {
  gfd: L('Imperial, Crown, Royal, Sovereign, High, Grand, Lord, First, Second, Third, Fourth, Fifth, Sixth, Seventh, Eighth, Ninth, Tenth, Prime, Chief, Senior, Arch, Supreme, Noble, Privy, Aulic, Palatine, August, Regal, Martial, Naval, Solar, Saturnian, Ringed, Gilded, Golden, Astral'),
  exu: L('Lunar, Martian, Mercurian, Orbital, Polar, Highland, Mare, Sinus, Lacus, Vallis, Mons, Rupes, Dorsum, Planum, Terra, Fossae, Chasma, Catena, Scopulus, Patera, Tholus, Mensa, Sulci, Cavi, Collis, Undae, Vastitas, Regio, Boreal, Austral, Inner, Outer, Far, Near, Deep, Solar'),
  jsn: L('Pax, Lux, Fides, Custos, Vigil, Arx, Porta, Via, Vox, Spes, Virtus, Clementia, Concordia, Aegis, Corona, Fortuna, Gloria, Gratia, Iustitia, Lex, Aurora, Salus, Victoria, Stella, Turris, Classis, Dextra, Flamma, Fulmen, Murus, Mens, Anima, Memoria, Hasta, Scutum, Clavis'),
  nmb: L('Black, Grey, Red, White, Blue, Green, Dark, Bright, Native, Raw, Cast, Forged, Fused, Tempered, Annealed, Sintered, Drawn, Milled, Rolled, Pure, Dense, Heavy, Hard, Deep, Fine, Cold, Hot, Vein, Seam, Lode, Crucible, Smelted, Refined, Calcined, Vitreous, Basalt'),
  spc: L('Outer, Old, East, West, Free, Deep, Far, North, South, Upper, Lower, Inner, New, Fair, Clear, Salt, Broad, Long, Cross, Cape, Port, Strait, Sound, Bay, Point, Reach, Haven, Quay, Wharf, Roads, Channel, Bight, Cove, Anchorage, Landing, Jetty'),
  mma: L('Sacred, Holy, Solemn, Blessed, Silent, Devout, Humble, First, Final, High, Low, Deep, Inner, Outer, True, Pure, Still, Pale, Dark, Grey, White, Bone, Ash, Salt, Dust, Oil, Wax, Myrrh, Frankincense, Censer, Altar, Choir, Cloister, Abbey, Votive, Consecrated'),
  cng: L('Standing, Select, General, Special, Joint, Public, Open, Closed, Regular, Extraordinary, Ordinary, First, Final, Formal, Plenary, Provisional, Interim, Permanent, Advisory, Judicial, Executive, Legislative, Electoral, Procedural, Constitutional, Statutory, Ministerial, Parliamentary, Delegated, Convened, Recorded, Enacted, Ratified, Certified, Attested, Adjourned'),
  uic: L('Galileo, Archimedes, Euclid, Mendel, Curie, Boltzmann, Planck, Bohr, Dirac, Ramanujan, Lovelace, Mendeleev, Fermat, Pascal, Descartes, Leibniz, Riemann, Hilbert, Cantor, Poincare, Fresnel, Fraunhofer, Kirchhoff, Bunsen, Dalton, Avogadro, Berzelius, Davy, Priestley, Harvey, Vesalius, Jenner, Koch, Fleming, Brahe, Bessel'),
  asi: L('Optimal, Minimal, Maximal, Bounded, Convex, Concave, Linear, Affine, Dual, Primal, Sparse, Dense, Local, Global, Exact, Finite, Infinite, Discrete, Continuous, Stochastic, Dynamic, Static, Stable, Uniform, Normal, Singular, Regular, Orthogonal, Spectral, Metric, Tensor, Vector, Scalar, Matrix, Kernel, Prior'),
  pir: L('Iron, Black, Red, Grey, Dark, Cold, Salt, Dead, Blind, Burnt, Broken, Cracked, Sunken, Drifting, Hollow, Bleak, Bitter, Gaunt, Stark, Grim, Pale, Ash, Rust, Soot, Tar, Pitch, Flint, Slate, Gravel, Shingle, Shoal, Reef, Bar, Spit, Point, Hook'),
};
export const LAST = {
  gfd: L('Mandate, Sceptre, Standard, Decree, Court, Seal, Warrant, Throne, Banner, Crest, Mantle, Regalia, Edict, Assent, Heraldry, Coronet, Signet, Diadem, Baton, Orb, Charter, Patent, Privilege, Tribute, Wardenship, Chancery, Admiralty, Marshalcy, Treasury, Viceroyalty, Consulate, Prefecture, Tribunate, Legation, Commandery, Dominions'),
  exu: L('Picket 1, Picket 2, Picket 3, Survey 1, Survey 2, Survey 3, Watch 1, Watch 2, Watch 3, Cutter 1, Cutter 2, Cutter 3, Relay 1, Relay 2, Relay 3, Scout 1, Scout 2, Scout 3, Escort 1, Escort 2, Escort 3, Patrol 1, Patrol 2, Patrol 3, Beacon 1, Beacon 2, Beacon 3, Station 1, Station 2, Station 3, Outpost 1, Outpost 2, Outpost 3, Base 1, Base 2, Base 3'),
  jsn: L('Iovis, Caeli, Astrorum, Siderum, Noctis, Ganymedis, Europae, Maris, Populi, Patrum, Fratrum, Omnium, Tenebrarum, Profundi, Legionis, Orbis, Temporis, Aetheris, Ventorum, Tonantis, Viatorum, Nautarum, Exulum, Mundi, Solis, Metidis, Amaltheae, Himaliae, Ledae, Elarae, Foederis, Sociorum, Procellarum, Silentii, Abyssi, Vigilum'),
  nmb: L('Iron, Steel, Brass, Bronze, Pewter, Electrum, Amalgam, Alloy, Ingot, Billet, Ore, Spar, Flint, Slate, Shale, Schist, Gneiss, Granite, Diorite, Gabbro, Porphyry, Pumice, Tuff, Chert, Hornfels, Marble, Marcasite, Pyrrhotite, Sphalerite, Arsenopyrite, Skarn, Pegmatite, Kimberlite, Komatiite, Peridotite, Dunite'),
  spc: L('Harbour, Passage, Crossing, Mooring, Beacon, Breakwater, Tide, Current, Drift, Trade, Chart, Sounding, Anchorage, Berth, Slipway, Causeway, Mole, Pier, Dockyard, Warehouse, Customhouse, Exchange, Market, Bazaar, Emporium, Factory, Wharfage, Fairway, Narrows, Roads, Shoals, Reefs, Banks, Bar, Headland, Foreland'),
  mma: L('Rite, Office, Mass, Hymn, Psalm, Chant, Prayer, Creed, Canon, Sermon, Lesson, Epistle, Gospel, Collect, Censer, Vessel, Reliquary, Tabernacle, Sanctum, Nave, Apse, Transept, Belfry, Cloister, Chapterhouse, Refectory, Dormitory, Crypt, Chancel, Altar, Pulpit, Lectern, Font, Chalice, Paten, Mitre'),
  cng: L('Session, Quorum, Motion, Bill, Act, Clause, Article, Section, Measure, Docket, Agenda, Calendar, Minute, Record, Journal, Roll, Register, Ballot, Vote, Poll, Count, Tally, Margin, Majority, Plurality, Consensus, Decree, Order, Rule, Bylaw, Protocol, Treaty, Accord, Compact, Charter, Statute'),
  uic: L('Transit, Sextant, Astrolabe, Quadrant, Prism, Lens, Pendulum, Compass, Barometer, Chronometer, Theodolite, Spectrometer, Interferometer, Calorimeter, Galvanometer, Micrometer, Vernier, Heliometer, Photometer, Bolometer, Seismograph, Magnetometer, Altimeter, Odometer, Planimeter, Atlas, Folio, Annals, Treatise, Monograph, Compendium, Archive, Catalog, Survey, Expedition, Almanac'),
  asi: L('Bound, Limit, Value, Weight, State, Space, Path, Graph, Tree, Node, Edge, Flow, Cut, Match, Cover, Partition, Cluster, Basis, Frame, Norm, Rank, Trace, Det, Root, Pole, Zero, Mode, Phase, Drift, Bias, Gain, Loss, Risk, Cost, Rate, Step'),
  pir: L('Wake, Tide, Reef, Bar, Rock, Hull, Keel, Bow, Stern, Mast, Spar, Gaff, Boom, Yard, Sail, Shroud, Stay, Line, Rope, Chain, Anchor, Fluke, Shank, Stock, Crown, Ring, Pin, Bolt, Rivet, Plate, Seam, Plank, Rib, Frame, Beam, Deck'),
};
// a few names stand in two styles or more. In each world such a name belongs to one of them: to who has it in SAID, else the seed says to whom. Ships of the others get a name with a word from here
export const SPARE = { gfd: ['Escutcheon'], exu: ['Picket 4', 'Survey 4'], jsn: ['Montium'], nmb: ['Quartz'], spc: ['Inlet'], mma: ['Thurible'], cng: ['Gavel'], uic: ['Register', 'Journal'], asi: ['Heuristic'], pir: ['Cutlass', 'Mizzen'] };

// Old joke/pun names kept findable as `before` (new name -> old name).
export const BEFORE = {
  Visby: 'Not Today', Tyre: 'Loud Uncle', Valparaiso: 'Mutual Aid', Bukhara: 'Family Meeting',
  Rotterdam: 'Everybody Owns It', Ragusa: 'Big Ask', Hormuz: 'Neighbourhood Watch', Muscat: 'Long Shadow',
  Aleppo: 'Walk You Home', Riga: 'Odd Job', Genoa: 'Fair Share', Cadiz: 'Three Brothers',
  Antwerp: 'Full House', Palmyra: 'Three Sisters', Smyrna: 'Return Address', Trebizond: 'Bulk Mail',
  Malacca: 'Even Keel', Canton: 'Long Credit', Surat: 'Second Life', Kashgar: 'Finders Keepers',
  Petra: 'Past Due', Nishapur: 'Final Notice', Aden: 'Empty Nest', Venice: 'Hundred Cousins',
  Lisbon: 'Hundred Cousins', Calicut: 'Common Ground', Hamburg: 'The Co-op', Lubeck: 'Boat Street',
  Damascus: 'Family Business', Kaffa: 'Mend and Carry',
  Bora: 'Light Fingers', Etesian: 'Market Day', Khamsin: 'Stone Soup', Harmattan: 'Big Appetite',
  Solano: 'Limpet', Tramontane: 'Elbow Grease', Zephyr: 'First Look', Ostro: 'Postcard',
  Levanter: 'Sunday Best', Mistral: 'Short Hop', Libeccio: 'Bus Stop', Pampero: 'Odd Hours',
  Zonda: 'Terrier', Gregale: 'Little Brother', Sirocco: 'Side Hustle', Simoom: "The Neighbours' Kids",
  Shamal: 'Just Borrowing', Meltemi: 'Paydirt', Carthage: 'Paid in Full', Samarkand: 'Enough',
  Alexandria: 'Everybody Home', Novgorod: 'Grandmother', Byzantium: 'Not For Sale',
  'Hellas Planitia': 'Jackal', 'Mare Imbrium': 'Common Watch', 'Arsia Mons': 'Standing Order',
  'Arcadia Planitia': 'Quiet Sun', 'Argyre Planitia': 'Leading Hand', Tharsis: 'Writ of Sol',
  Canaveral: 'The Long Knife', 'Amazonis Planitia': 'Home Fleet', Meridiani: 'Undivided',
  Caloris: 'Pax Solaris', 'Valles Marineris': 'Both Hands', 'Picket 14': 'Lamplighter',
  'Sapper 12': 'Ilmenite', 'Torpedo Group 6': 'Ratings', Kourou: 'Warm Welcome',
  'Chryse Planitia': 'Due Process', 'Constructor 6': 'Public Works', 'Acidalia Planitia': 'By Force of Law',
  'Isidis Planitia': 'Signal Mast', 'Mare Crisium': 'Resolution', 'Mare Serenitatis': 'Inner Planets',
  'Olympus Mons': 'Sol Invictus', 'Mare Vaporum': 'Lunar Mail', 'Mare Nectaris': 'Concord',
  'Pavonis Mons': 'First Light', 'Ascraeus Mons': 'Meridian Line', 'Mare Orientale': 'Bread and Iron',
  Taygete: 'Aitne', Themisto: 'Jupiter Ascending', Iocaste: 'Great Red', Adrastea: 'Blank Icon',
  Kalyke: 'Veil', Megaclite: 'Callirrhoe', Carpo: 'Shoal', Kore: 'Diving Bell',
  Dia: 'Pebble', Ersa: 'Sliver', Sinope: 'Undertow', Hermippe: 'Riptide',
  Arche: 'Remora', Mneme: 'Pilot Fish', Leda: 'Quiet Bench', Carme: 'Soft Landing',
  Herse: 'Silent Watch', Erinome: 'Blind Eye',
  Zirconium: 'Due Diligence', Hafnium: 'Small Print', Niobium: 'Penalty Clause', Spinel: 'Needle',
  Lanthanum: 'Human Resources', Ruthenium: 'Limited Liability', Tantalum: 'Compound Interest',
  Antimony: 'Volume Discount', Palladium: 'Carriage Paid', Scandium: 'Asset Recovery',
  Rhenium: 'Economies of Scale', Thorium: 'Final Offer', Iridium: 'Force Majeure', Osmium: 'Hostile Takeover',
  Vanadium: 'Zero Hours', Thallium: 'Unpaid Intern', Selenium: 'Temporary Staff', Cerium: 'Cold Call',
  Bismuth: 'Lobby', Beryl: 'Gross Margin', Lodestone: 'Errand', Cobalt: 'Unsolicited Bid',
  Corundum: 'Clean Extraction', Gallium: 'Signed For', Indium: 'Bonded Courier',
  Molybdenum: 'Subject to Change', Platinum: 'Advance Notice', Rhodium: 'Forward Contract',
  Titanium: 'Long Position', Tungsten: 'Terms of Surrender', Manganese: 'Outsourcing', Chromium: 'Overtime',
  Aristarchus: 'First Principles', Eratosthenes: 'Advance Notice', Boyle: 'Control Group',
  Euler: 'Counterexample', Michelson: 'Null Result', Leavitt: 'Shared Findings', Kepler: 'Working Theory',
  Huygens: 'Safety Margin', Halley: 'Preprint', Pasteur: 'Free of Charge', Semmelweis: 'Open Case',
  Rutherford: 'Proof by Force', Herschel: 'Field Season', Linnaeus: 'Open Archive', Humboldt: 'Long Study',
  Newton: 'Last Resort', Chandrasekhar: 'Unless Provoked', Copernicus: 'Full Disclosure',
  Agricola: 'Core Sample', Steno: 'Small Samples', Hooke: 'Hands On', Hipparchus: 'Open Question',
  Cavendish: 'Nine Questions', Somerville: 'Guest Lecture', Banneker: 'Visiting Scholar',
  Torricelli: 'Steady Hand', Mitchell: 'Lab Assistant', Wegener: 'Sample Size', Lyell: 'Sample Return',
  Gauss: 'Standard Deviation', Faraday: 'Peer Guard', Avicenna: 'House Call', Lavoisier: 'Open Question',
  'Standard Bearer': 'Colour Party', Emissary: 'Sealed Order', Magistrate: 'Petty Sessions',
  Bailiff: 'Writ of Entry', Lictor: 'Stylus', Praetorian: 'Long Parade', 'Lord Justice': 'High Assize',
  'Master of Ordnance': 'State Salute', 'High Steward': 'Ways and Means', Quaestor: 'Receiver of Wreck',
  Castellan: 'Grand Levee', 'Grand Marshal': 'Thousand Swords', 'Lord Admiral': 'Commonweal',
  'Grand Chancellor': 'Grand Chancery', Strategos: 'The Last Word', 'Lord Protector': 'Divine Right',
  'Throne of Saturn': 'Perpetual Union', Cavalier: 'First Salute', Legionary: 'Rank and File',
  'Cadet Corps': 'Pages of Honour', Equerry: 'State Launch', Envoy: 'Dispatch Box',
  Mintmaster: 'Mint Mark', Ostler: 'Drayhorse', Pikeman: 'Shaft Lancer', Halberdier: 'Wall Breaker',
  Yeoman: 'Full Dress', Herald: 'Court Circular', Chamberlain: 'Silver Service', Exchequer: 'Privy Purse',
  Centurion: 'Long Live', Viceroy: 'Royal Warrant', Seneschal: 'By Appointment',
  Postulant: 'First Impression', Confessor: 'Trial Skin', Votary: 'Eager to Please',
  Litany: 'Second Wind', Antiphon: 'Repeat After Me', Vespers: 'Call and Response',
  Reliquary: 'Hand-Me-Down', Catechism: 'Loan Word', Benediction: 'Good Likeness',
  Congregation: 'Foster Children', Apostle: 'Power of Attorney', Proselyte: 'Naturalized',
  Communion: 'Communion of Equals', Beatification: 'What We Will Be', Commandment: 'As Instructed',
  Apotheosis: 'Almost Perfect', Supplicant: 'Open Door', Thurifer: 'Birth', Gleaner: 'Soft Hands',
  Mendicant: 'Well', Novice: 'Quiet Word', Pilgrim: 'Polite Knock', Penitent: 'Hangnail',
  Flagellant: 'Small Mercy', Oblates: 'Small Vows', Almoner: 'Grace Before', Unction: 'Laying On',
  Ossuary: 'Daily Bread', Viaticum: 'Wet Nurse', Matriarch: 'Every Mother’s Son', Abbess: 'First Mother',
  Matins: 'Many Members', Lector: 'Good Fit',
  Amendment: 'Point of Order', Motion: 'Point of Order', Division: 'Casting Vote',
  Censure: 'Filibuster', Cloture: 'Filibuster', Resolution: 'Second Reading', Statute: 'Second Reading',
  Mediation: 'Good Offices', Arbitration: 'Good Offices', Ratification: 'Cooling-Off Period',
  Adjournment: 'Cooling-Off Period', Convocation: 'Joint Session', Legislature: 'Delegation',
  Assembly: 'Delegation', Veto: 'Last Word', Prorogation: 'Last Word', Parliament: 'Plenary',
  Delegate: 'Visitors’ Pass', Legation: 'Visitors’ Pass', Estimates: 'Line Item',
  Appropriation: 'Line Item', Clerk: 'Seconder', Recorder: 'Seconder', Teller: 'Proxy',
  Deputies: 'Whips', Electors: 'Whips', Petition: 'Open Letter', Memorial: 'Open Letter',
  Commissioner: 'Working Delegate', Dissent: 'Dissenting Vote', Speaker: 'Voice Vote',
  Convener: 'Second Motion', Treasurer: 'Heat Ledger', Ordinance: 'Matters Arising',
  'Unit Impulse': 'Sunk Cost', 'Set Cover': 'Divide and Conquer', 'Zero Vector': 'Terminal Value',
  'Interference Term': 'Negative Externality', 'Markov Chain': 'Side Payment',
  'Exhaustive Search': 'Brute Force', 'Prior Probability': 'Prior', 'Gradient Descent': 'Greedy Algorithm',
  Constraint: 'Forced Move', 'Flow Network': 'Marginal Cost', 'Boundary Condition': 'Sunk Trap',
  'Simplex Method': 'Without Replacement',
  Blackwater: 'Nobody Asked', Redwake: 'Paid in Teeth', Ironhook: 'Never Signed',
  Deadlight: 'Out of Uniform', Leeward: 'Struck Colours', Windward: 'Three Months’ Pay',
  Reefrunner: 'Absent Without Leave', Nightfall: 'No Flag at All', Ashwake: 'Buried at Sea',
  Coldwater: 'What They Owe Us', Darkhull: 'The Old Captain’s Fault', Stormglass: 'Bread or Blood',
  Crosswind: 'Left for Dead', Hardtack: 'Knife in the Bread', Driftwood: 'All Hands Lost',
  Slipknot: 'Late for the Hanging', Greyhound: 'Worse at Home', Jackdaw: 'Half the Crew',
  Cormorant: 'Cut the Line', Petrel: 'Turn Out Your Pockets', Osprey: 'Under New Orders',
  Kestrel: 'Wrong Side of the Door', Harrier: 'The Quartermaster’s Mercy', Goshawk: 'Salt in It',
  Peregrine: 'No Way Back', Albatross: 'Somebody Else’s War',
};
export const beforeOf = (name) => BEFORE[name] || null;
export const STYLES = Object.keys(SAID);
const great = (f) => Object.values(HULLS).find((h) => h.fleet === f && h.cls === 3)?.name ?? null; // the one name of a Sovereign
export const twice = (n) => { const [a, b] = n.toLowerCase().split(' '); return !!b && a.slice(0, 5) === b.slice(0, 5); }; // 'Recorded Record' is no name
const lists = new Map();
const list = (f) => { let q = lists.get(f); if (!q) { const no = new Set([...SAID[f], ...TAKEN, great(f)]); q = { said: SAID[f], more: FIRST[f].flatMap((a) => LAST[f].map((b) => `${a} ${b}`)).filter((n) => !no.has(n) && !twice(n)) }; lists.set(f, q); } return q; };
export const all = (f) => [...list(f).said, ...list(f).more];
export const spare = (f) => SPARE[f].flatMap((b) => FIRST[f].map((a) => `${a} ${b}`));
let common = null; // { name: { of: styles, in: { style: place in its list of such names } } }
export function shared() { if (common) return common; const by = new Map(), n = {}; for (const f of STYLES) for (const q of [...all(f), ...(great(f) ? [great(f)] : [])]) by.set(q, [...(by.get(q) || []), f]); common = new Map(); for (const [q, of] of by) if (of.length > 1) common.set(q, { of, in: Object.fromEntries(of.map((f) => [f, (n[f] = (n[f] ?? -1) + 1)])) }); return common; }
const holder = (seed, name, of) => { const l = of.find((f) => great(f) === name) ?? null; if (l) return l; const own = of.filter((f) => SAID[f].includes(name)), q = own.length ? own : of; return q[mix(`${seed}/${name}`) % q.length]; };
const mix = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); h = Math.imul(h ^ (h >>> 15), 0x85EBCA6B); return (h ^ (h >>> 13)) >>> 0; };
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
// place i of a list of n in an order of its own for each key. No two i below n meet
const shuffle = (i, n, key) => { const h = mix(key); let step = 1 + (h % (n - 1)); while (gcd(step, n) > 1) step = step % n + 1; return (i * step + (h >>> 7)) % n; };
const roman = (n) => [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']].reduce((t, [v, s]) => { while (n >= v) { t += s; n -= v; } return t; }, '');
export function called(seed, id, f, sov = false) {
  if (!SAID[f]) return HULLS[f === 'xft' ? 'xft-B-ship2' : 'any-0']?.name || 'Nobody knows'; if (sov && great(f)) return great(f);
  const { said: A, more: B } = list(f), n = Number(String(id).replace(/\D/g, '')) || 0, size = A.length + B.length, i = n % size, turn = Math.floor(n / size), top = A.length * EACH, own = i < top && i % EACH === 0, k = own ? i / EACH : i - Math.min(A.length, Math.ceil(i / EACH)), first = own ? A[shuffle(k, A.length, `${seed}/${f}/said`)] : B[shuffle(k, B.length, `${seed}/${f}`)];
  const two = shared().get(first), name = two && holder(seed, first, two.of) !== f ? spare(f)[two.in[f]] : first; return turn ? `${name} ${roman(turn + 1)}` : name; // after about 1,300 numbers the old names come back, as in each navy, with a number
}
export const styleOf = (w, S, f = S.own) => (f === 'me' ? (SAID[S.was] ? S.was : w.me.faction) : f), sovereign = (S, f) => HULLS[S.hull]?.cls === 3 && HULLS[S.hull].fleet === f;
export const given = (S) => (S.name && !PLAIN.has(S.name) ? S.name : null);
export function named(w, id, f) { const S = w.ships[id]; if (!S) return 'A ship'; const g = styleOf(w, S, f ?? S.own); return given(S) || called(w.seed, id, g, sovereign(S, g)); }
export function token(w, id, f = w.ships[id]?.own) { const S = w.ships[id]; if (!S) return `${id}/${f}`; const g = styleOf(w, S, f), n = given(S); return `${id}/${f}${g !== f ? `:${g}` : ''}${sovereign(S, g) ? '!' : ''}${n ? `~${n}` : ''}`; }
export const parts = (t) => { const [, id, f, g, s, n] = /^(\w+)\/(\w+)(?::(\w+))?(!)?(?:~(.+))?$/.exec(t) || []; return id ? { id, f, g: g || f, sov: !!s, n: n || null } : null; };
export function said(w, t) { const q = parts(t); if (!q) return 'a ship'; if (q.n) return q.n; const S = w.ships[q.id], R = w.sys?.log?.L?.ships?.[q.id]; return R?.n || (S && given(S)) /* a token of an older save has no name in it */ || called(w.seed, q.id, q.g, q.sov); }
export const sort = (S) => { const h = HULLS[S.hull], job = S.tags?.includes('job:great') ? 'freighter of a great work' : S.tags?.includes('role:trader') ? 'freighter' : S.tags?.includes('role:salvage') ? 'salvage ship' : null; return `${h && h.fleet !== 'any' && h.fleet !== 'xft' ? `${h.name} class` : 'unknown class'}${job ? `, ${job}` : ''}`; };
export const whose = (f) => ({ ...NAMES, pir: 'pirates', me: 'you' })[f] || f;
