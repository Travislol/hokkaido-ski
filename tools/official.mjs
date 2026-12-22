// 官方雪道数据(来源: niseko.ne.jp 地图 / annupuri.info / rusutsu.com trail map / sapporo-teine.com course)
// [OSM 英文名(或别名,|分隔), 显示英文名, 日文名, 区域, 难度 1初 2中 3高 4专家, 官方长度 m, 最大坡度°, 平均坡度°, 夜滑, 雪面 g压雪 u不压雪 m雪包]
export const AREAS = { niseko: ['比罗夫 Grand Hirafu', '花园 HANAZONO', '二世谷村 Niseko Village', '安努普利 Annupuri', '茂岩 Moiwa'], rusutsu: ['West Mt. 西山', 'East Mt. 东山', 'Mt. Isola 伊佐拉'], teine: ['Highland 高地区', 'Olympia 奥林匹亚区'] };
const T = s => s.trim().split('\n').map(l => { const c = l.split(';').map(v => v.trim()); return { key: c[0].split('|'), en: c[1] || c[0].split('|')[0], ja: c[2], area: +c[3], d: +c[4], len: +c[5] || 0, max: +c[6] || 0, avg: +c[7] || 0, night: +c[8] || 0, surf: c[9] || 'g' }; });
export const RUNS = {
  niseko: T(`Family@0;Family;ファミリー;0;1;750;17;7;1
Alpen;;アルペン;0;2;814;28;15;1
Boyo;;望羊;0;1;700;20;11;1
Center;;センター;0;2;900;25;12;1
Dynamic@0;Dynamic;ダイナミック;0;3;530;30;18;0
Furiko;;フリコ;0;2;460;30;20;0
Green;;グリーン;0;1;840;25;14;0
Holiday;;ホリデー;0;1;2883;19;9;1
Jumbo;;ジャンボ;0;2;1200;34;17;0
Kogen;;高原;0;1;595;16;10;1
Kokutai|Ni-kabe;Kokutai & Ni-Kabe;国体・第2の壁;0;3;1100;34;18;0;m
Large;;ラージ;0;3;650;32;19;0;u
Miharashi;;見晴;0;3;880;32;18;0;u
Onsenzawa;;温泉沢;0;3;268;40;16;0;u
Rinkan;;林間;0;2;780;17;14;0;u
Shirakaba@0;Shirakaba;白樺;0;1;945;20;13;1
Super;;スーパー;0;3;1220;35;18;0
Beginners access;;初級者迂回路;0;1;342;20;14;1
King Area Access Pass|King area access pass;King Area Access Pass;キングエリア連絡通路;0;1;300;10;4;0
Konayuki;;粉雪;0;3;403;37;21;0;u
Sennoki;;せんの木;0;1;1080;30;10;1
Youtei Sunset;;羊蹄サンセット;1;2;1238;29;20;0
Renraku;;連絡;1;1;281;10;10;0
Parallel;;パラレル;1;2;575;20;14;0
Mango Salad;;マンゴーサラダ;1;1;800;8;7;0
Crystal Garden;;クリステルガーデン;1;2;1047;17;7;0
Legend of Shinya;;レジェンド・オブ・シンヤ;1;3;896;30;14;0
Colly's Folly;;コリーズフォリー;1;2;550;22;17;0
Juicy Fruit;;ジューシーフルーツ;1;1;800;12;7;1
Stairway to Heaven;;ステアウェイ・トゥ・ヘブン;1;2;1200;26;13;0
Hanazono Park;;HANAZONOパーク;1;2;0;0;0;1
Silver Dream;;シルバードリーム;1;1;2700;20;8;1
Setsuzoku;;接続;1;2;257;24;16;0
Blueberry Fields;;ブルーベリーフィールズ;1;4;0;0;0;0;u
Strawberry Fields;;ストロベリーフィールズ;1;4;0;0;0;0;u
Wonderland;;ワンダーランド;2;2;960;25;14;0
Dabesa;;だべさ;2;1;1880;26;8;0
Junkyard;;ジャンクヤード;2;2;300;23;20;0
Superstition;;スーパースティション;2;3;970;35;13;0
Jagaimo;;じゃがいも;2;3;250;26;17;0
Namara;;なまら;2;2;650;27;18;0
Misoshiru;;みそしる;2;3;850;32;25;0;m
Cruiser;;クルーザー;2;1;900;17;7;1
Koguma;;こぐま;2;2;350;27;12;1
Banzai;;ばんざい;2;1;950;15;7;1
Don't Bliink;Don't Blink;ドント・ブリンク;2;2;260;24;11;0
Shaky Knees;;シェイキー・ニーズ;2;1;650;9;4;0
Final Fling;;ファイナルフリング;2;1;650;9;4;0
Ageimo;;あげいも;2;1;1200;0;0;0
Snorkel;;シューノケル;2;3;0;0;0;0;u
Joppin;;じょっぴん;2;3;0;0;0;0
Zangi;;ざんぎ;2;3;0;0;0;0
Konbu;;こんぶ;2;3;0;0;0;0
Yard Sale;;ヤードセール;2;3;0;0;0;0
Ukairo;;迂回路;2;2;0;0;0;0
Boomerang;;ブーメラン;2;1;0;0;0;0
Enchantment;;エンチャントメント;2;1;0;0;0;0
Make Sense;;メイク・センス;2;1;0;0;0;0
Unforgettable;;アンフォゲッタブル;2;1;0;0;0;0
Pure Magic;;ピュアマジック;2;1;0;0;0;1
Next Stage;;ネクストステージ;2;1;0;0;0;0
Family@3;Family;ファミリー;3;1;580;11;6;1
Paradise;;パラダイス;3;1;560;12;11;1
Junior;;ジュニア;3;1;960;13;9;1
Utopia;;ユートピア;3;2;600;22;15;0
Panorama;;パノラマ;3;2;475;24;19;0
Silver;;シルバー;3;2;150;22;20;0
"S" ji;"S" Ji;S字;3;2;700;20;14;0
Shirakaba@3;Shirakaba;白樺;3;2;800;20;16;0
Dynamic@3;Dynamic;ダイナミック;3;2;390;33;19;1
Champion;;チャンピオン;3;3;565;25;21;0
Merchen;Märchen;メルヘン;3;3;277;28;18;0
Challenge;;チャレンジ;3;3;250;33;21;0;m
Fukayuki-rinkan;Deep Snow Forest;深雪林間;3;3;400;34;24;0;u
Giant Run;;ジャイアント;4;3;0;0;0;0
Expert Run;;エキスパート;4;3;0;0;0;0;u
Shirakaba Slope;;白樺スロープ;4;3;0;0;0;0
Sky Slope;;スカイスロープ;4;2;0;0;0;0
Forest Run;;フォレスト;4;2;0;0;0;0
Main Burn;;メインバーン;4;2;0;0;0;0
Family Run;;ファミリー;4;1;0;0;0;0
Fairy Tale;;フェアリーテイル;4;1;0;0;0;0`),
  rusutsu: T(`Family;;ファミリー;0;1;650;12;10;0
White Lover;;ホワイトラバー;0;1;650;11;10;1
Bambi;;バンビ;0;2;650;21;18;1
Eva;;エバー;0;2;650;21;14;1
Elite;;エリート;0;3;600;26;16;0
Natural|Tree Run;Natural;ナチュラル・林間;0;3;750;26;16;0;u
Tiger;;タイガー;0;4;300;29;22;0;u
Rainbow;;レインボー;0;1;2000;13;8;1
Dynamic;;ダイナミック;0;3;650;25;17;1
Sky;;スカイ;0;3;500;27;15;1;u
Giant;;ジャイアント;0;3;1200;26;13;0
East Vivaldi;;イーストヴィヴァルディ;1;2;2300;24;11;0
East Trail;Easy Trail;イージートレイル;1;1;750;8;7;0
Fuboru;;フーボル;1;1;1200;16;8;0
East Tignes;;イーストティーニュ;1;2;2500;19;11;0
Super East;;スーパーイースト;1;4;500;40;32;0;u
Across A;;アクロスA;1;3;300;33;29;0;u
Across B;;アクロスB;1;3;200;33;22;0;u
Joint;;連絡;1;1;200;8;7;0
Furikozawa;;フリコ沢;2;1;2100;10;7;0
Isola Grand;;イゾラグラン;2;2;3500;20;12;0
Isola-A;Isola A;イゾラA;2;4;1000;27;24;0;u
Isola-B;Isola B;イゾラB;2;3;800;25;22;0;u
Isola-C;Isola C;イゾラC;2;2;550;25;17;0
Isola-D;Isola D;イゾラD;2;2;800;21;13;0
Isola-D Bypass;Isola D Bypass;イゾラD迂回;2;1;380;14;12;0
Isola Top Bypass;Isola Summit Bypass;イゾラ山頂迂回;2;1;350;10;6;0
Isola Grand Bypass;;イゾラグラン迂回;2;1;690;16;10;0
Steamboat-A;Steamboat A;スティームボートA;2;2;2200;26;12;0
Steamboat-B;Steamboat B;スティームボートB;2;2;2100;26;12;0
Rusutsu No.1;;ルスツNo.1;2;4;380;35;22;0;u
Heavenly Canyon;;ヘブンリーキャニオン;2;3;1850;29;13;0;u
Heavenly Spirit;;ヘブンリースピリット;2;3;550;22;19;0;u
Heavenly View;;ヘブンリービュー;2;2;2700;16;9;0
Heavenly Ridge A;;ヘブンリーリッジA;2;3;1250;30;14;0
Heavenly Ridge B;;ヘブンリーリッジB;2;2;1000;20;12;0
Heavenly Trail;;ヘブンリートレイル;2;2;350;18;15;0`),
  teine: T(`City View Cruise;;シティビュークルーズ;0;2;1200;21;13;0
City View Panarama;City View Panorama;シティビューパノラマ;0;2;1200;30;13;0
Sapporo Olympic Course） Women’s Giants Slalom;Women's Giant Slalom (1972 Olympics);女子大回転;0;3;2000;34;16;0
North Face;Kitakabe (North Face);北かべ;0;4;1500;36;20;0;m
Natural;;ナチュラル;0;1;4000;12;8;0
#506729393;Men's & Women's Slalom (1972 Olympics);男女回転;0;3;700;34;21;0
Paradise;;パラダイス;0;1;600;24;12;1
Rainbow;;レインボー;1;1;1700;11;5;0
Shirakaba Sun Shine;;白樺サンシャイン;1;1;520;20;13;1
Shirakaba Sun Trap;;白樺サントラップ;1;1;520;21;13;0
Shirakaba Sun Rise;;白樺サンライズ;1;2;300;20;14;1
Shirakaba Sun Dance;;白樺サンダンス;1;1;350;15;9;0
Seikadai Ocean Daive;Seikadai Ocean Dive;聖火台オーシャンダイブ;1;3;520;38;20;0;m
Seikadai Ocean Cruise;;聖火台オーシャンクルーズ;1;2;520;23;20;0
Seikadai Ocean Stream;;聖火台オーシャンストリーム;1;1;800;15;9;0`),
};
