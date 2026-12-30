// Parole comuni -> alimenti da mostrare per primi. Solo corrispondenze vere, niente "simili".
const NOMI=[
['caffe','b994'],['caffe espresso','b994 b1190'],['caffe macchiato','b1190'],['te','b803'],['the','b803'],['te freddo','b804'],['the freddo','b804'],['acqua','b47'],
['latte','b62 b59 b64'],['latte intero','b62 b63'],['latte parzialmente scremato','b59 b61'],['latte soia','b72'],['latte avena','b14114'],['latte riso','b13450'],['latte mandorla','b14113'],['yogurt','b52 b587'],['yogurt bianco','b52 b587'],
['cornetto','b836 b834'],['brioche','b836 b834'],['croissant','b836 b834'],['fette biscottate','b930 b929'],['marmellata','b696'],['confettura','b696'],['nutella','b703'],['crema nocciole','b703'],
['pane','b823 b821 b10446'],['pane bianco','b823'],['pane integrale','b821'],['pan carre','b826 b825'],['pancarre','b826 b825'],['pane toast','b826 b825'],['baguette','b845'],['crackers','b950'],
['pasta','b800 b1063'],['pasta cruda','b800'],['pasta cotta','b1063'],['pasta integrale','b801 b1064'],['spaghetti','b800 b1063'],['penne','b800 b1063'],['riso','b427 b1066'],['riso cotto','b1066'],['riso basmati','b427 b1066'],['polenta','b1619 b425'],['farina','b205'],['pizza','b1535'],
['uovo','b290 b1070'],['uovo sodo','b1070'],['albume','b411'],['pollo','b22 b20 b13276'],['petto pollo','b22 b20 b13276'],['prosciutto','b693 b691'],['prosciutto crudo','b693'],['prosciutto cotto','b691 b692'],['wurstel','b1082 b1589'],['fettina vitello','b662'],['macinato','b1105 b13317'],['carne macinata','b1105 b13317'],['bistecca','b32 b3'],
['tonno','b417 b418 b756'],['tonno scatola','b417 b418'],['tonno naturale','b417'],['gamberi','b766 b14293'],['merluzzo','b285 b13350'],
['parmigiano','b482'],['formaggio spalmabile','b14207'],['philadelphia','b14207'],['fiocchi latte','b505'],['burro','b51 b49'],
['olio','b591'],['olio extravergine oliva','b591'],['olio evo','b591'],['zucchero','b470 b471'],['zucchero canna','b471'],
['insalata','b1127 b459'],['insalata verde','b1127'],['pomodoro','b348'],['pomodorini','b348'],['pelati','b637'],['patate','b813 b1057 b14258'],['patate fritte','b10449 b10450'],['patatine fritte','b10449 b10450'],['pure patate','b1518 b863'],['carote','b355'],['zucchine','b367 b1654'],['melanzane','b349 b1653'],['peperoni','b360 b359'],['finocchi','b352'],['fagiolini','b353 b1009'],
['fagioli','b13388 b13387'],['borlotti','b13388 b13387'],['cannellini','b13388 b13387'],
['mela','b378'],['pera','b382'],['fragole','b385'],['spremuta','b576'],['spremuta arancia','b576'],['uva','b478'],['funghi','b1128'],['pesca','b401'],['avena','b198'],['fiocchi avena','b198'],
['cioccolato','b196 b195'],['cioccolato fondente','b196'],['cioccolata fondente','b196'],['arachidi','b282 b14092'],['burro arachidi','b751'],
['cola','b498 b499'],['coca cola','b498 b499'],['coca cola zero','b499'],['pepsi','b498 b499'],['birra','b816'],['vino','b509 b511'],['vino rosso','b509 b10477'],['vino bianco','b511 b510'],['prosecco','b551'],['spumante','b551'],
['panino prosciutto','b1557 b1558'],['panino prosciutto crudo','b1549 b1550'],['panino mozzarella','b1561'],['panino salame','b1555']
];
