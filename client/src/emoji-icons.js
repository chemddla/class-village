// 게임 곳곳의 이모지를 색연필 그림으로 (icons.js 와 같은 선·결·면 색). 게임 자료(shared)는 이모지 그대로 두고 화면에서만 바꾼다
// startEmojiIcons() 를 한 번 부르면 화면에 들어오는 글자 속 이모지가 저절로 그림이 된다
import {
  X, ShoppingBasket, Undo2, Anchor, Anvil, Apple, Archive, Armchair, Axe, Backpack, Bacon, Barrel, Beef, Bird, Bone, BookOpen, Bot,
  BrickWall, Bridge, Bug, Cap, Carrot, Castle, Cat, ChartColumn, Check, Cheese, Cherry, ChevronsDown,
  ChevronsUp, CircleCheck, Citrus, ClipboardList, Clock, Cloud, CloudFog, CloudLightning, CloudRain, Coffee, Compass,
  Construction, Crown, CupSoda, Diamond, Dog, DoorOpen, Droplet, Droplets, Drumstick, FaceAngry, FaceGrinning,
  FaceSlightlySmiling, Feather, Fence, FerrisWheel, Fish, Flag, Flame, FlaskConical, Flower, Gem, Gift,
  Glasses, Grape, Hamburger, Hammer, Hand, HandHelping, Handbag, Handshake, HardHat, Heart, Hourglass, House,
  IceCreamCone, Image as ImageIcon, Inbox, Jacket, Keyboard, Landmark, Leaf, LeafyGreen, LibraryBig, LifeBuoy, Lightbulb, Lock,
  Luggage, Mailbox, Map as MapIcon, Menu, Milk, Moon, MoonStar, Mountain, Music, Nut, Package, Palette, Panda, PartyPopper,
  PenTool, Pencil, PersonRunning, PersonSitting, Pickaxe, Pill, PlantPot, Rabbit, RadioTower, Rainbow,
  RefreshCw, Road, Ruler, Scale, Scissors, Screw, Scroll, Search, Shield, Shirt, ShoppingBag, ShoppingCart,
  ShowerHead, Signpost, Skull, Slice, Snail, Snowflake, Sofa, Sparkle, Sparkles, SportShoe, Sprout, Squirrel,
  Star, Stone, Store, Sun, Sunrise, Sunset, Sword, Swords, Target, Tent, TentTree, Timer, Tornado, Trash2,
  TreeDeciduous, TreePalm, TreePine, Trophy, Truck, Turtle, Umbrella, User, Users, UtensilsCrossed, Video, WandSparkles, Wheat,
  Wind, Zap,
} from 'lucide';
import { svg, DEFS, PAW, SKY, LEAF, MINT, PINK, CORAL, PEACH, ORANGE, GOLD, WOOD, LILAC, STONE } from './icons.js';

// lucide 에 없는 그림 (24×24 · 선 2 · 둥근 끝 규칙으로 직접 그림. 원본: 그리기 도우미로 귀 등 겹치는 원은 바깥 호만)
const D = {
  cactus: [["path", {"d": "M9 21V6a3 3 0 0 1 6 0v15z"}], ["path", {"d": "M9 15H7a3.5 3.5 0 0 1-3.5-3.5V9"}], ["path", {"d": "M15 12.5h2a3.5 3.5 0 0 0 3.5-3.5V6.5"}], ["path", {"d": "M4 21.5h16"}]],
  statue: [["path", {"d": "M7 3h10l2.5 11-2 7.5h-11l-2-7.5z"}], ["path", {"d": "M7.5 9h9", "wash": "none"}], ["path", {"d": "M12 9v5h-1.5", "wash": "none"}], ["path", {"d": "M9.5 17.8h5", "wash": "none"}]],
  pyramid: [["path", {"d": "M12 3 22 20H2z"}], ["path", {"d": "M12 3l3.5 17", "wash": "none"}], ["path", {"d": "M7 11.5h6.7", "wash": "none"}]],
  bear: [["circle", {"cx": "12", "cy": "13.5", "r": "7"}], ["path", {"d": "M6.01 9.88A2.6 2.6 0 1 1 8.9 7.22"}], ["path", {"d": "M15.1 7.22A2.6 2.6 0 1 1 17.99 9.88"}], ["path", {"d": "M9.5 12.3h.01"}], ["path", {"d": "M14.5 12.3h.01"}], ["ellipse", {"cx": "12", "cy": "16.4", "rx": "2.6", "ry": "2"}], ["path", {"d": "M12 15.8h.01"}]],
  koala: [["circle", {"cx": "12", "cy": "13.5", "r": "6.5"}], ["path", {"d": "M5.6 12.38A3.4 3.4 0 1 1 8.46 8.05"}], ["path", {"d": "M15.54 8.05A3.4 3.4 0 1 1 18.4 12.38"}], ["ellipse", {"cx": "12", "cy": "15", "rx": "1.6", "ry": "2.2"}], ["path", {"d": "M9.2 12h.01"}], ["path", {"d": "M14.8 12h.01"}]],
  tiger: [["circle", {"cx": "12", "cy": "13", "r": "8.5"}], ["path", {"d": "M4.6 8.8A2.6 2.6 0 1 1 8 5.5"}], ["path", {"d": "M16 5.5A2.6 2.6 0 1 1 19.4 8.8"}], ["path", {"d": "M12 4.5v3.8"}], ["path", {"d": "M3.5 14.5h3.3"}], ["path", {"d": "M17.2 14.5h3.3"}], ["path", {"d": "M8.5 11h.01"}], ["path", {"d": "M15.5 11h.01"}], ["path", {"d": "M10 16.8c1.2 1 2.8 1 4 0"}]],
  monkey: [["circle", {"cx": "12", "cy": "12.5", "r": "8"}], ["path", {"d": "M4.3 9.8a2.7 2.7 0 1 0 0 5"}], ["path", {"d": "M19.7 9.8a2.7 2.7 0 1 1 0 5"}], ["ellipse", {"cx": "12", "cy": "14.8", "rx": "5.4", "ry": "4.4", "wash": "#ffe3c4", "line": "none"}], ["path", {"d": "M9 11.5h.01"}], ["path", {"d": "M15 11.5h.01"}], ["path", {"d": "M9.5 16c1.6 1.4 3.4 1.4 5 0"}]],
  pig: [["circle", {"cx": "12", "cy": "12.8", "r": "7.5"}], ["path", {"d": "M6.4 7.8 5 3.5l4.3 2.2"}], ["path", {"d": "M17.6 7.8 19 3.5l-4.3 2.2"}], ["ellipse", {"cx": "12", "cy": "14.6", "rx": "3", "ry": "2.2"}], ["path", {"d": "M11 14.6h.01"}], ["path", {"d": "M13 14.6h.01"}], ["path", {"d": "M9 10.8h.01"}], ["path", {"d": "M15 10.8h.01"}]],
  fox: [["path", {"d": "M4 4l4.5 4h7L20 4v7c0 5-4 9.5-8 9.5S4 16 4 11z"}], ["path", {"d": "M9 12.5h.01"}], ["path", {"d": "M15 12.5h.01"}], ["path", {"d": "M12 17h.01"}], ["path", {"d": "M4.5 13.5 9 15"}], ["path", {"d": "M19.5 13.5 15 15"}]],
  wolf: [["path", {"d": "M5 3l3.5 5h7L19 3l1 9c0 4.5-4 8.5-8 9.5-4-1-8-5-8-9.5z"}], ["path", {"d": "M9 12.5h.01"}], ["path", {"d": "M15 12.5h.01"}], ["path", {"d": "M10.5 16.5h3L12 18.2z"}]],
  cow: [["rect", {"x": "5.5", "y": "5", "width": "13", "height": "16.5", "rx": "5.5"}], ["path", {"d": "M6 8.5C3.5 8.5 2 6.5 2 3.5"}], ["path", {"d": "M18 8.5c2.5 0 4-2 4-5"}], ["ellipse", {"cx": "12", "cy": "17.2", "rx": "5.2", "ry": "3.2", "wash": "#ffb3c6", "line": "none"}], ["path", {"d": "M12.5 6h5v7c-3 .5-5-2.5-5-7z", "wash": "#8a7a70", "line": "none"}], ["path", {"d": "M9 11.5h.01"}], ["path", {"d": "M15 11.5h.01"}], ["path", {"d": "M10.2 17.2h.01"}], ["path", {"d": "M13.8 17.2h.01"}]],
  chicken: [["path", {"d": "M8 7.5C6.8 4 9.3 2.6 10.8 4.6c.4-2.6 3-2.6 3.3 0 1.7-1.5 3.6.2 2.2 2.9z", "wash": "#ef7d74"}], ["circle", {"cx": "12", "cy": "14", "r": "7.5"}], ["path", {"d": "M8.6 12.6h.01"}], ["path", {"d": "M15.4 12.6h.01"}], ["path", {"d": "M9.5 15h5L12 18.8z", "wash": "#f5a742"}]],
  frog: [["ellipse", {"cx": "12", "cy": "14.5", "rx": "8.5", "ry": "6"}], ["path", {"d": "M6.07 10.72A2.9 2.9 0 1 1 10.37 7.79"}], ["path", {"d": "M13.63 7.79A2.9 2.9 0 1 1 17.93 10.72"}], ["path", {"d": "M7.5 8.2h.01"}], ["path", {"d": "M16.5 8.2h.01"}], ["path", {"d": "M7.5 15.5c3 2 6 2 9 0"}]],
  owl: [["path", {"d": "M4 3l4.5 2.2h7L20 3v11.5a8 7.5 0 0 1-16 0z"}], ["circle", {"cx": "8.3", "cy": "10.5", "r": "2.6", "wash": "#ffffff", "line": "none"}], ["circle", {"cx": "15.7", "cy": "10.5", "r": "2.6", "wash": "#ffffff", "line": "none"}], ["path", {"d": "M8.5 10.5h.01"}], ["path", {"d": "M15.5 10.5h.01"}], ["path", {"d": "M12 13.5v1.8"}]],
  hedgehog: [["path", {"d": "M4 18c-1.5-5 2-10 8-10 3.5 0 6 2 7 4l3 2.5c.4.4.2 1-.3 1H20c-.5 2-2 2.5-3.5 2.5z"}], ["path", {"d": "M7 11.5 5 9.5"}], ["path", {"d": "M10 9.6 9.5 7"}], ["path", {"d": "M13.6 9.5 14.6 7"}], ["path", {"d": "M8 14.8l-2.5-1"}], ["path", {"d": "M11 12.5l-1-2"}], ["path", {"d": "M17.2 13h.01"}], ["path", {"d": "M8 18v2"}], ["path", {"d": "M15 18v2"}]],
  croc: [["path", {"d": "M2 14.5V12a4 4 0 0 1 4-4h1.5a2.8 2.8 0 0 1 5.5 0h6.5a2.5 2.5 0 0 1 2.5 2.5v7a2.5 2.5 0 0 1-2.5 2.5H6a4 4 0 0 1-4-4z"}], ["path", {"d": "M9 14.5h13"}], ["path", {"d": "M10.2 8.5h.01"}], ["path", {"d": "M12.5 15.5l1.5 2 1.5-2zM16.5 15.5l1.5 2 1.5-2z", "wash": "#ffffff", "line": "none"}]],
  dragon: [["path", {"d": "M5 11a7 7 0 0 1 14 0v3a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5z"}], ["path", {"d": "M7.2 6.3 5.5 2.5l4 2.4"}], ["path", {"d": "M16.8 6.3l1.7-3.8-4 2.4"}], ["path", {"d": "M9 10.5h.01"}], ["path", {"d": "M15 10.5h.01"}], ["path", {"d": "M10.5 15.5h.01"}], ["path", {"d": "M13.5 15.5h.01"}], ["path", {"d": "M3 13.5l2-1"}], ["path", {"d": "M21 13.5l-2-1"}]],
  dino: [["path", {"d": "M3 15c2.5 0 4 1 5 3l1 3h2l-1-4 3-1v5h2v-6l2-2v-3h3V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v4c-3 0-6 2-9 6z"}], ["path", {"d": "M16 5.6h.01"}], ["path", {"d": "M15 13h2"}]],
  butterfly: [["path", {"d": "M12 9C10.5 6 7.5 3.5 4 3.5 3 7 4.5 10 8 11c-3 1-4 4-2 6 2 1.2 4.5-.5 6-4z"}], ["path", {"d": "M12 9c1.5-3 4.5-5.5 8-5.5 1 3.5-.5 6.5-4 7.5 3 1 4 4 2 6-2 1.2-4.5-.5-6-4z"}], ["path", {"d": "M12 8v11"}], ["path", {"d": "M12 8 10.5 5"}], ["path", {"d": "M12 8l1.5-3"}]],
  mosquito: [["ellipse", {"cx": "12", "cy": "14.5", "rx": "2.9", "ry": "5"}], ["circle", {"cx": "12", "cy": "6.5", "r": "2.6"}], ["path", {"d": "M12 4V1.3"}], ["path", {"d": "M9.5 11C6 7 3 7.2 1.5 9c1.2 3.2 4.3 4.2 8 3.5z", "wash": "#eaf6ff"}], ["path", {"d": "M14.5 11c3.5-4 6.5-3.8 8-2-1.2 3.2-4.3 4.2-8 3.5z", "wash": "#eaf6ff"}], ["path", {"d": "M9 16.5 5 21"}], ["path", {"d": "M15 16.5l4 4.5"}]],
  spider: [["circle", {"cx": "12", "cy": "14.5", "r": "4"}], ["circle", {"cx": "12", "cy": "8", "r": "2.4"}], ["path", {"d": "M8.4 12.6 4 10l-1-4"}], ["path", {"d": "M15.6 12.6 20 10l1-4"}], ["path", {"d": "M8 15H3l-1 3"}], ["path", {"d": "M16 15h5l1 3"}], ["path", {"d": "M9.2 17.5l-3 3"}], ["path", {"d": "M14.8 17.5l3 3"}]],
  teddy: [["circle", {"cx": "12", "cy": "8", "r": "4.5"}], ["path", {"d": "M7.92 6.1A1.8 1.8 0 1 1 9.79 4.08"}], ["path", {"d": "M14.21 4.08A1.8 1.8 0 1 1 16.08 6.1"}], ["path", {"d": "M13.18 12.34A5 5 0 1 1 10.82 12.34"}], ["path", {"d": "M7.6 14 5 16"}], ["path", {"d": "M16.4 14l2.6 2"}], ["path", {"d": "M10.5 7.5h.01"}], ["path", {"d": "M13.5 7.5h.01"}], ["path", {"d": "M12 9.6h.01"}]],
  ninja: [["circle", {"cx": "11.5", "cy": "12", "r": "9"}], ["path", {"d": "M3 9.2h17v5.6H3z", "wash": "#ffe3c4"}], ["path", {"d": "M8.5 12h.01"}], ["path", {"d": "M14.5 12h.01"}]],
  scarecrow: [["path", {"d": "M3 8.5h18"}], ["path", {"d": "M7 8.5 9 2.5h6l2 6z"}], ["path", {"d": "M7.5 8.5a4.6 5.5 0 0 0 9 0z", "wash": "#ffe3c4"}], ["path", {"d": "M12 14v8"}], ["path", {"d": "M4 17.5h16"}]],
  snowman: [["circle", {"cx": "12", "cy": "7", "r": "4.3"}], ["path", {"d": "M14.5 10.5A6 6 0 1 1 9.5 10.5"}], ["path", {"d": "M7.5 3.2h9"}], ["path", {"d": "M10.3 7h.01"}], ["path", {"d": "M13.7 7h.01"}], ["path", {"d": "M12 14h.01"}], ["path", {"d": "M12 18h.01"}]],
  butter: [["path", {"d": "M2.5 12 7 6.5h14.5L17 12z"}], ["path", {"d": "M2.5 12v7H17v-7"}], ["path", {"d": "M17 19l4.5-5V6.5"}]],
  bread: [["path", {"d": "M5 21V11a4 4 0 0 1-1-7.5C6 2 9 2 12 2s6 0 8 1.5A4 4 0 0 1 19 11v10z"}], ["path", {"d": "M9 7.5l1.5 1.5"}], ["path", {"d": "M13 7.5l1.5 1.5"}]],
  pickle: [["path", {"d": "M4 20a3 3 0 0 1 0-4.2L15.8 4a3 3 0 0 1 4.2 4.2L8.2 20a3 3 0 0 1-4.2 0z"}], ["path", {"d": "M9 13h.01"}], ["path", {"d": "M12 10h.01"}], ["path", {"d": "M15 7h.01"}]],
  tin: [["path", {"d": "M5 5v14c0 1.5 3 2.6 7 2.6s7-1.1 7-2.6V5"}], ["ellipse", {"cx": "12", "cy": "5", "rx": "7", "ry": "2.6", "wash": "#e3e9f0"}], ["path", {"d": "M6.2 11.5c3.5 1.4 8 1.4 11.6 0v5c-3.6 1.4-8 1.4-11.6 0z", "wash": "#fff3d8", "line": "none"}]],
  peach: [["path", {"d": "M12 7.5c-4-3-9 0-9 5 0 5 4 8.5 9 8.5s9-3.5 9-8.5c0-5-5-8-9-5z"}], ["path", {"d": "M12 7.5c-1.5 3-1.5 7 0 10"}], ["path", {"d": "M12 7.5c0-2 1.5-4.5 4.5-4.5 0 2.5-2 4.5-4.5 4.5z"}]],
  pear: [["path", {"d": "M12 6c-2 0-3 2-3 4 0 1-.5 2-2 3.5A5.5 5.5 0 0 0 12 22a5.5 5.5 0 0 0 5-8.5c-1.5-1.5-2-2.5-2-3.5 0-2-1-4-3-4z"}], ["path", {"d": "M12 6V3"}], ["path", {"d": "M12 4.5c1-1.5 3-2 4.5-1.5-.5 1.5-2.5 2.5-4.5 1.5z"}]],
  blueberry: [["circle", {"cx": "12", "cy": "7.5", "r": "4.7"}], ["circle", {"cx": "7.5", "cy": "15.8", "r": "4.7"}], ["circle", {"cx": "16.5", "cy": "15.8", "r": "4.7"}], ["path", {"d": "M12 7h.01"}], ["path", {"d": "M7.5 15.3h.01"}], ["path", {"d": "M16.5 15.3h.01"}]],
  onion: [["path", {"d": "M12 2.5c0 3-8 6-8 11.5a8 7.5 0 0 0 16 0c0-5.5-8-8.5-8-11.5z"}], ["path", {"d": "M12 8c-3 3.5-3.4 9-1 13"}]],
  tomato: [["path", {"d": "M12 7c-5 0-8 3-8 7s3.5 7 8 7 8-3 8-7-3-7-8-7z"}], ["path", {"d": "M8.5 5.5 12 7l3.5-1.5"}], ["path", {"d": "M12 7V3.5"}]],
  fries: [["path", {"d": "M5 10h14l-2 11H7z"}], ["path", {"d": "M7.5 10V4.5"}], ["path", {"d": "M10.5 10V3"}], ["path", {"d": "M13.5 10V3"}], ["path", {"d": "M16.5 10V5"}]],
  balls: [["path", {"d": "M3 13h18a9 7.5 0 0 1-18 0z"}], ["path", {"d": "M5 13a3 3 0 0 1 6 0"}], ["path", {"d": "M13 13a3 3 0 0 1 6 0"}], ["path", {"d": "M9 10.4a3 3 0 0 1 6 0"}]],
  juicebox: [["path", {"d": "M7 8h10v13H7z"}], ["path", {"d": "M7 8l2-3h6l2 3"}], ["path", {"d": "M14 5V2h3"}], ["path", {"d": "M10 13h4"}]],
  honey: [["path", {"d": "M6 9c-2 2-2 9 1 11h10c3-2 3-9 1-11z"}], ["path", {"d": "M5 9h14"}], ["path", {"d": "M8 9V6h8v3"}], ["path", {"d": "M10 9v3a1 1 0 0 0 2 0V9"}]],
  jar: [["path", {"d": "M7 6h10v1c1.5 1 2 2 2 4v8a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-8c0-2 .5-3 2-4z"}], ["rect", {"x": "7", "y": "3", "width": "10", "height": "3", "rx": "1"}]],
  lotion: [["path", {"d": "M8 10h8l1 2v8a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-8z"}], ["path", {"d": "M10 10V6h4v4"}], ["path", {"d": "M10 4h5"}], ["path", {"d": "M12 4V2h3"}]],
  log: [["path", {"d": "M7.5 6.5h9a5.5 5.5 0 0 1 0 11h-9"}], ["circle", {"cx": "7.5", "cy": "12", "r": "5.5", "wash": "#f3dcb4"}], ["circle", {"cx": "7.5", "cy": "12", "r": "2.2", "wash": "#b8834c", "line": "none"}]],
  lotus: [["path", {"d": "M12 4c2 2 3 4.5 3 7s-1 4-3 5c-2-1-3-2.5-3-5s1-5 3-7z"}], ["path", {"d": "M11 15.8c-3 .2-6.5-1.5-8-5.8 3 0 5.5 1 7 3"}], ["path", {"d": "M13 15.8c3 .2 6.5-1.5 8-5.8-3 0-5.5 1-7 3"}], ["path", {"d": "M3 20h18"}]],
  tulip: [["path", {"d": "M7 5l2.5 2L12 4l2.5 3L17 5v4a5 5 0 0 1-10 0z"}], ["path", {"d": "M12 14v8"}], ["path", {"d": "M12 19c-2-3-4.5-4-6.5-4 0 3 3 5 6.5 4"}]],
  mushroom: [["path", {"d": "M3 12a9 8 0 0 1 18 0z"}], ["path", {"d": "M9 12v6a3 3 0 0 0 6 0v-6"}], ["path", {"d": "M8 8.5h.01"}], ["path", {"d": "M15.5 7h.01"}], ["path", {"d": "M12 9.5h.01"}]],
  swirl: [["path", {"d": "M12 12.5a1.8 1.8 0 0 1 1.8-1.8 4.3 4.3 0 0 1-1 6.5A6 6 0 0 1 5.5 12 7.3 7.3 0 0 1 13 4.5 8.8 8.8 0 0 1 21 13.5a9 9 0 0 1-5 7.5"}]],
  bouquet: [["circle", {"cx": "6.5", "cy": "7.5", "r": "3.6"}], ["circle", {"cx": "17.5", "cy": "7.5", "r": "3.6", "wash": "#ffd77a"}], ["circle", {"cx": "12", "cy": "5", "r": "3.6"}], ["path", {"d": "M5.5 12h13L14 22h-4z", "wash": "#a8d98f"}]],
  comet: [["circle", {"cx": "16", "cy": "8", "r": "4"}], ["path", {"d": "M12.8 10.8 3 20.5"}], ["path", {"d": "M12.2 7.8 6 14"}], ["path", {"d": "M16 12 10 18"}]],
  boom: [["path", {"d": "M12 2L13.76 7.75L19.07 4.93L16.25 10.24L22 12L16.25 13.76L19.07 19.07L13.76 16.25L12 22L10.24 16.25L4.93 19.07L7.75 13.76L2 12L7.75 10.24L4.93 4.93L10.24 7.75Z"}]],
  anger: [["path", {"d": "M9 3v4a2 2 0 0 1-2 2H3"}], ["path", {"d": "M15 3v4a2 2 0 0 0 2 2h4"}], ["path", {"d": "M9 21v-4a2 2 0 0 0-2-2H3"}], ["path", {"d": "M15 21v-4a2 2 0 0 1 2-2h4"}]],
  zzz: [["path", {"d": "M3 11h5l-5 6h5"}], ["path", {"d": "M11 5h4l-4 5h4"}], ["path", {"d": "M16 14h5l-5 6h5"}]],
  bang: [["path", {"d": "M8.5 2.5h7L14 14.5h-4z"}], ["circle", {"cx": "12", "cy": "19.5", "r": "2"}]],
  ice: [["path", {"d": "M12 3l8 4.5v9L12 21l-8-4.5v-9z"}], ["path", {"d": "M4 7.5l8 4.5 8-4.5"}], ["path", {"d": "M12 12v9"}], ["path", {"d": "M7 11v3"}]],
  ball: [["circle", {"cx": "12", "cy": "12", "r": "8.5"}]],
  tile: [["rect", {"x": "4", "y": "4", "width": "16", "height": "16", "rx": "3"}]],
  hole: [["ellipse", {"cx": "12", "cy": "13", "rx": "10", "ry": "6"}], ["ellipse", {"cx": "12", "cy": "14", "rx": "7", "ry": "3.4", "wash": "#4a3b2a", "line": "none"}]],
  fountain: [["path", {"d": "M3 15h18v2a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z"}], ["path", {"d": "M12 15V7"}], ["path", {"d": "M12 7C9 4 6 5 5 10"}], ["path", {"d": "M12 7c3-3 6-2 7 3"}], ["path", {"d": "M10 4.5h4"}]],
  crystal: [["circle", {"cx": "12", "cy": "10", "r": "7"}], ["path", {"d": "M7.5 15.5 6 21h12l-1.5-5.5"}], ["path", {"d": "M8.8 7.2A3.5 3.5 0 0 1 11 5.6"}]],
  lantern: [["path", {"d": "M7 5.5c-5 3-5 10 0 13h10c5-3 5-10 0-13z"}], ["path", {"d": "M8 5.5V3h8v2.5"}], ["path", {"d": "M12 18.5V22"}], ["path", {"d": "M12 8.5v7"}]],
  window: [["rect", {"x": "4", "y": "3", "width": "16", "height": "18", "rx": "1.5"}], ["path", {"d": "M12 3v18"}], ["path", {"d": "M4 12h16"}]],
  web: [["path", {"d": "M12 1.5v21"}], ["path", {"d": "M2.9 6.75l18.2 10.5"}], ["path", {"d": "M21.1 6.75 2.9 17.25"}], ["path", {"d": "M12 4.5c1.5 2.5 3.7 3.8 6.5 3.75-1.3 2.6-1.3 5 0 7.5-2.8 0-5 1.3-6.5 3.75-1.5-2.45-3.7-3.75-6.5-3.75 1.3-2.5 1.3-4.9 0-7.5C8.3 8.3 10.5 7 12 4.5z"}]],
  drawer: [["rect", {"x": "4", "y": "3", "width": "16", "height": "18", "rx": "2"}], ["path", {"d": "M4 9h16"}], ["path", {"d": "M4 15h16"}], ["path", {"d": "M10 6h4"}], ["path", {"d": "M10 12h4"}], ["path", {"d": "M10 18h4"}]],
  bag: [["path", {"d": "M10 7h4c4 2 6.5 6 6.5 9a5 5 0 0 1-5 5h-7a5 5 0 0 1-5-5c0-3 2.5-7 6.5-9z"}], ["path", {"d": "M10 7 8 3h8l-2 4"}], ["path", {"d": "M14 12.6a2.6 2.6 0 1 0 0 4.4"}]],
  bat: [["path", {"d": "M10 9.5 16.5 3a3.2 3.2 0 0 1 4.5 4.5L14.5 14z"}], ["path", {"d": "M11.5 12.5 3 21"}]],
  bow: [["path", {"d": "M12 12C9 9 4.5 7 3.2 9s0 6 2.8 6 6-3 6-3z"}], ["path", {"d": "M12 12c3-3 7.5-5 8.8-3s0 6-2.8 6-6-3-6-3z"}], ["path", {"d": "M11 13l-3 7"}], ["path", {"d": "M13 13l3 7"}]],
  trap: [["path", {"d": "M2 15h20v5.5H2z"}], ["path", {"d": "M5 15c0-6 3.5-9.5 9-9.5"}], ["circle", {"cx": "16.5", "cy": "11", "r": "3.2", "wash": "#ffd77a"}]],
  vest: [["path", {"d": "M9 3 5 6v14h5v-6h4v6h5V6l-4-3-3 5z"}], ["path", {"d": "M5 15.5h5"}], ["path", {"d": "M14 15.5h5"}]],
  jeans: [["path", {"d": "M6 2h12l1 20h-5l-2-12-2 12H5z"}], ["path", {"d": "M6 6h12"}]],
  sock: [["path", {"d": "M8 2h7v10l3 3a3 3 0 0 1-4 5l-5-4a3 3 0 0 1-1-2z"}], ["path", {"d": "M8 6h7"}]],
  boot: [["path", {"d": "M7 2h7v10l5 3a3 3 0 0 1 2 3v3H7z"}], ["path", {"d": "M7 6h7"}], ["path", {"d": "M7 18h14"}]],
  scarf: [["path", {"d": "M6 4c3 2 9 2 12 0l1 4c-4 2-10 2-14 0z"}], ["path", {"d": "M8 8.6V20h4V9"}], ["path", {"d": "M9 20v2"}], ["path", {"d": "M11 20v2"}]],
  roll: [["ellipse", {"cx": "10", "cy": "6", "rx": "5", "ry": "2.5"}], ["ellipse", {"cx": "10", "cy": "6", "rx": "1.5", "ry": "0.8"}], ["path", {"d": "M5 6v13c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5V6"}], ["path", {"d": "M15 12h5v8h-5"}]],
  hut: [["path", {"d": "M2 13 12 4l10 9"}], ["path", {"d": "M5 11v9h14v-9"}], ["path", {"d": "M10 20v-5h4v5"}], ["path", {"d": "M7.5 8.6 5.6 12"}], ["path", {"d": "M16.5 8.6l1.9 3.4"}]],
  yarn: [["circle", {"cx": "12", "cy": "12", "r": "8"}], ["path", {"d": "M6.2 6.6c4 1 7.6 5 8.6 12.6"}], ["path", {"d": "M10 4.2c3 2 6 6 6.6 11.4"}], ["path", {"d": "M4.3 10.4c3 0 7 3 8 9.4"}]],
  crayon: [["path", {"d": "M2.5 21.5 5 14 15.5 3.5l5 5L10 19z"}], ["path", {"d": "M12 7l5 5"}]],
  sponge: [["rect", {"x": "4", "y": "7", "width": "16", "height": "11", "rx": "2"}], ["path", {"d": "M4 11h16"}], ["path", {"d": "M8 14.8h.01"}], ["path", {"d": "M12 14.3h.01"}], ["path", {"d": "M16 14.8h.01"}]],
  bucket: [["path", {"d": "M5 9h14l-1.5 11a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2z"}], ["path", {"d": "M5 9a7 6 0 0 1 14 0"}]],
  dress: [["path", {"d": "M8 2h8l-1.5 6.5L20 22H4L9.5 8.5z"}]],
  arrow: [["path", {"d": "M4 20 19 5"}], ["path", {"d": "M12.5 5H19v6.5"}], ["path", {"d": "M4 15v5h5"}], ["path", {"d": "M7 14v3h3"}]],
  ladder: [["path", {"d": "M8 3v18"}], ["path", {"d": "M16 3v18"}], ["path", {"d": "M8 7h8"}], ["path", {"d": "M8 12h8"}], ["path", {"d": "M8 17h8"}]],
};

D.shrimp = [['path', { d: 'M4 20.5c-2.5-7.5 2.5-14.5 10-15.5 3.5-.5 5.5 1.3 5.5 3.8 0 3.7-4.5 3.6-7 6s-2.200 5.7-4.5 6.7-3.5 0-4-1z' }], ['path', { d: 'M18.5 6l2-3.5 2 4.5-3 1.5z', wash: '#f59a8c' }], ['path', { d: 'M8.5 12.5h.01M13 9h.01M7 17h.01', wash: 'none' }]];
D.rod = [['path', { d: 'M3 21.5 16.5 3.5' }], ['path', { d: 'M16.5 3.5c4 1.5 5 5 4.7 10v3.2a2.5 2.5 0 0 1-5 0', wash: 'none' }], ['circle', { cx: '9.6', cy: '16.6', r: '2.9' }]];
D.archery = [['path', { d: 'M5 2.8C14.5 2 22 9.5 21.2 19z' }], ['path', { d: 'M3 21 20.5 3.5M15.8 3h5.2v5.2', wash: 'none' }]];
// 메달: 색으로 등수를 가리므로 원을 크게 (lucide 것은 원이 작아 셋이 같아 보인다)
D.medal = [['path', { d: 'M4.5 2.5h15L14.5 9h-5z', wash: '#e9807a' }], ['circle', { cx: '12', cy: '15', r: '7' }]];
D.bed = [['path', { d: 'M2 12.5h20v6H2z' }], ['path', { d: 'M4.6 12.5v-1.7a2 2 0 0 1 2-2h2.8a2 2 0 0 1 2 2v1.7z', wash: '#ffffff' }], ['path', { d: 'M2 4.5v17' }], ['path', { d: 'M22 12.5v9' }]];

// 유물 토기 · 선인장 열매 (사막)
D.jar = [['path', { d: 'M9 3h6v3.2c3.4 1.4 5 4 5 7 0 4-3 7.8-5 7.8H9c-2 0-5-3.8-5-7.8 0-3 1.6-5.6 5-7z' }], ['path', { d: 'M7.5 3h9', wash: 'none' }], ['path', { d: 'M4.6 11.5l2.5 2 2.4-2 2.5 2 2.5-2 2.4 2 2.5-2', wash: 'none' }]];
D.cactusfruit = [['path', { d: 'M12 5.5c4 0 6.2 3.5 6.2 8S15.5 21.5 12 21.5s-6.2-3.5-6.2-8 2.2-8 6.2-8z' }], ['path', { d: 'M8.6 6.5 7.5 3l3 1.5L12 2l1.5 2.5 3-1.5-1.1 3.5c-2 1.2-4.8 1.2-6.8 0z', wash: '#8fcf7a' }], ['path', { d: 'M9.5 12h.01M14.5 12h.01M12 15.5h.01M9.7 18h.01M14.3 18h.01', wash: 'none' }]];

const DARK = '#9a86c0', WHITE = '#ffffff';
// 이모지 → [그림, 면 색]. 면 색이 없으면 선만
const MAP = {
  // 표시·조작
  '✔': [Check, LEAF], '✅': [CircleCheck, LEAF], '✕': [X], '✖': [X], '❌': [X, CORAL], '☰': [Menu], '🔄': [RefreshCw, LEAF],
  '🧎': [ChevronsDown], '⤴': [ChevronsUp], '🎥': [Video, SKY], '🤲': [HandHelping, PEACH], '✋': [Hand, PEACH], '🤝': [Handshake, PEACH],
  '🔒': [Lock, GOLD], '🔍': [Search, SKY], '📋': [ClipboardList, PEACH], '⌨': [Keyboard, STONE], '👥': [Users, SKY], '👤': [User, STONE],
  '⏱': [Timer, SKY], '⏳': [Hourglass, GOLD], '⌛': [Hourglass, GOLD], '🕰': [Clock, GOLD], '🗑': [Trash2, STONE], '📥': [Inbox, SKY],
  '🆘': [LifeBuoy, CORAL], '❗': [D.bang, CORAL], '💢': [D.anger], '💤': [D.zzz], '🎉': [PartyPopper, GOLD], '🎁': [Gift, PINK],
  '😋': [FaceGrinning, GOLD], '🙂': [FaceSlightlySmiling, GOLD], '😡': [FaceAngry, CORAL], '😠': [FaceAngry, CORAL],
  '🟢': [D.ball, '#9edb7f'], '🟡': [D.ball, '#ffdc5c'], '🔴': [D.ball, '#f47a6c'], '🔵': [D.ball, '#7cbcf2'], '⚪': [D.ball, WHITE], '⭕': [D.ball],
  '🟫': [D.tile, '#cf9f74'], '⬜': [D.tile, WHITE], '🟨': [D.tile, '#ffe285'], '🟩': [D.tile, '#a8de8f'],
  '❤': [Heart, CORAL], '💗': [Heart, PINK], '🩷': [Heart, PINK], '🤍': [Heart, WHITE], '💘': [[...Heart, ['path', { d: 'M3 21l5-5' }], ['path', { d: 'M16 8l5-5' }], ['path', { d: 'M18 3h3v3' }]], PINK],
  // 날씨·자연 현상
  '☀': [Sun, GOLD], '🌅': [Sunrise, GOLD], '🌇': [Sunset, ORANGE], '🌙': [Moon, GOLD], '🌑': [D.ball, DARK], '⭐': [Star, GOLD], '🌟': [Star, GOLD],
  '✨': [Sparkles, GOLD], '💫': [Sparkle, GOLD], '☁': [Cloud, WHITE], '🌧': [CloudRain, SKY], '🌩': [CloudLightning, GOLD], '🌫': [CloudFog, SKY],
  '❄': [Snowflake, SKY], '⛄': [D.snowman, WHITE], '🧊': [D.ice, SKY], '💨': [Wind, SKY], '🌪': [Tornado, STONE], '🌀': [D.swirl, LILAC],
  '⚡': [Zap, GOLD], '🔥': [Flame, ORANGE], '💧': [Droplet, SKY], '💦': [Droplets, SKY], '🩸': [Droplet, CORAL], '🌈': [Rainbow], '🌌': [MoonStar, LILAC],
  '☄': [D.comet, ORANGE], '💥': [D.boom, ORANGE], '🕳': [D.hole, '#8c7b69'],
  // 식물
  '🌳': [TreeDeciduous, LEAF], '🌲': [TreePine, LEAF], '🌿': [Leaf, LEAF], '🍂': [Leaf, ORANGE], '🌱': [Sprout, LEAF], '🌾': [Wheat, GOLD],
  '🌸': [Flower, PINK], '🌼': [Flower, GOLD], '🌷': [D.tulip, PINK], '💐': [D.bouquet, PINK], '🪷': [D.lotus, PINK], '🪴': [PlantPot, LEAF],
  '🌴': [TreePalm, LEAF], '🌵': [D.cactus, LEAF], '🍓': [D.cactusfruit, '#f08aa0'], '🏺': [D.jar, '#e6a578'], '🏜': [D.cactus, GOLD], '⛰': [Mountain, ORANGE], '🗿': [D.statue, GOLD], '🔺': [D.pyramid, GOLD],
  '🍄': [D.mushroom, CORAL], '🌰': [Nut, WOOD], '🪵': [D.log, WOOD], '🪨': [Stone, STONE],
  // 과일·음식
  '🍎': [Apple, CORAL], '🍑': [D.peach, PEACH], '🍊': [Citrus, ORANGE], '🍐': [D.pear, LEAF], '🍒': [Cherry, CORAL], '🍇': [Grape, LILAC],
  '🫐': [D.blueberry, '#a9b8f0'], '🥕': [Carrot, ORANGE], '🍅': [D.tomato, CORAL], '🥬': [LeafyGreen, LEAF], '🥒': [D.pickle, LEAF], '🧅': [D.onion, PEACH],
  '🍞': [D.bread, PEACH], '🧈': [D.butter, GOLD], '🧀': [Cheese, GOLD], '🥓': [Bacon, CORAL], '🥩': [Beef, CORAL], '🍗': [Drumstick, PEACH],
  '🍤': [D.shrimp, '#f2b25a'], '🍔': [Hamburger, ORANGE], '🍟': [D.fries, GOLD], '🧆': [D.balls, GOLD], '🥫': [D.tin, CORAL], '🥤': [CupSoda, CORAL],
  '🧃': [D.juicebox, ORANGE], '🥛': [Milk, SKY], '🍦': [IceCreamCone, PINK], '🍵': [Coffee, MINT], '🍯': [D.honey, GOLD], '🫙': [D.jar, GOLD],
  '🧴': [D.lotion, MINT], '➶': [D.arrow, WOOD], '↩': [Undo2, SKY], '🍽': [UtensilsCrossed], '🧺': [ShoppingBasket, WOOD], '🛢': [Barrel, WOOD], '🧪': [FlaskConical, MINT], '💊': [Pill, CORAL],
  // 동물·곤충
  '🐻': [D.bear, WOOD], '🧸': [D.teddy, PEACH], '🐨': [D.koala, STONE], '🐯': [D.tiger, ORANGE], '🐵': [D.monkey, WOOD], '🐷': [D.pig, PINK],
  '🦊': [D.fox, ORANGE], '🐺': [D.wolf, STONE], '🐄': [D.cow, WHITE], '🐔': [D.chicken, WHITE], '🐸': [D.frog, LEAF], '🦉': [D.owl, WOOD],
  '🦔': [D.hedgehog, WOOD], '🐊': [D.croc, LEAF], '🐉': [D.dragon, LILAC], '🦖': [D.dino, LEAF], '🐼': [Panda, WHITE], '🐰': [Rabbit, PINK],
  '🐱': [Cat, GOLD], '🐈': [Cat, STONE], '🐶': [Dog, WOOD], '🐕': [Dog, WOOD], '🐿': [Squirrel, WOOD], '🐢': [Turtle, LEAF], '🐌': [Snail, PEACH],
  '🦅': [Bird, WOOD], '🐟': [Fish, SKY], '🐠': [Fish, ORANGE], '🦋': [D.butterfly, LILAC], '🪲': [Bug, WOOD], '🦟': [D.mosquito, STONE],
  '🕷': [D.spider, STONE], '🕸': [D.web], '🐾': [PAW, WOOD], '🦴': [Bone, WHITE], '🪶': [Feather, PEACH],
  // 사람·옷
  '🥷': [D.ninja, STONE], '🧘': [PersonSitting, LILAC], '🏃': [PersonRunning, PEACH], '🧑‍🌾': [D.scarecrow, GOLD], '💇': [Scissors, LILAC],
  '👕': [Shirt, SKY], '👗': [D.dress, PINK], '👖': [D.jeans, SKY], '🧦': [D.sock, PINK], '👟': [SportShoe, SKY], '👢': [D.boot, WOOD],
  '🧢': [Cap, SKY], '🧣': [D.scarf, CORAL], '🧥': [Jacket, SKY], '🦺': [D.vest, ORANGE], '⛑': [HardHat, CORAL], '👓': [Glasses],
  '☂': [Umbrella, LILAC], '🎀': [D.bow, PINK], '👑': [Crown, GOLD], '🎒': [Backpack, ORANGE], '👜': [Handbag, PINK], '🧳': [Luggage, ORANGE],
  '🛍': [ShoppingBag, PEACH],
  // 도구·무기
  '⚔': [Swords, STONE], '🗡': [Sword, STONE], '🏹': [D.archery, WOOD], '🛡': [Shield, SKY], '🪓': [Axe, WOOD], '⛏': [Pickaxe, STONE],
  '🔨': [Hammer, WOOD], '⚒': [Anvil, STONE], '🔪': [Slice, STONE], '🔩': [Screw, STONE], '🎣': [D.rod, GOLD], '🪄': [WandSparkles, LILAC],
  '🎯': [Target, CORAL], '🪤': [D.trap, WOOD], '🏏': [D.bat, WOOD], '🎨': [Palette, GOLD], '🖍': [D.crayon, CORAL], '✏': [Pencil, GOLD],
  '🖋': [PenTool, LILAC], '📏': [Ruler, GOLD], '🧽': [D.sponge, GOLD], '🧶': [D.yarn, PINK], '🪣': [D.bucket, SKY], '🚿': [ShowerHead, SKY],
  '🔮': [D.crystal, LILAC], '💎': [Gem, SKY], '💠': [Diamond, MINT], '💰': [D.bag, GOLD], '⚖': [Scale, STONE], '🧭': [Compass, SKY],
  '🏆': [Trophy, GOLD], '🥇': [D.medal, '#ffc93c'], '🥈': [D.medal, '#c3cedb'], '🥉': [D.medal, '#d98a50'], '💀': [Skull, WHITE], '☠': [Skull, '#bfe59a'], '💡': [Lightbulb, GOLD], '🎵': [Music, LILAC],
  '📦': [Package, WOOD], '🗃': [Archive, WOOD], '🗄': [D.drawer, WOOD], '📜': [Scroll, PEACH], '📖': [BookOpen, PEACH], '📚': [LibraryBig, PEACH],
  '🗺': [MapIcon, LEAF], '📊': [ChartColumn, SKY], '📮': [Mailbox, CORAL], '🧻': [D.roll, WHITE], '🖼': [ImageIcon, GOLD], '🏮': [D.lantern, CORAL],
  // 건물·가구·장소
  '🚪': [DoorOpen, WOOD], '🪟': [D.window, SKY], '🪜': [D.ladder, WOOD], '🧱': [BrickWall, CORAL], '🏠': [House, ORANGE], '🏡': [House, LEAF],
  '🛖': [D.hut, GOLD], '⛺': [Tent, LEAF], '🏕': [TentTree, LEAF], '🏛': [Landmark, GOLD], '🏪': [Store, ORANGE], '🏰': [Castle, STONE],
  '🏗': [Construction, GOLD], '🚧': [Fence, WOOD], '🪑': [Armchair, PEACH], '🛋': [Sofa, PEACH], '🛏': [D.bed, PINK], '🛒': [ShoppingCart, GOLD],
  '🎠': [FerrisWheel, PINK], '🚩': [Flag, CORAL], '🏁': [Flag, STONE], '🪧': [Signpost, WOOD], '⛲': [D.fountain, SKY], '🌉': [Bridge, STONE],
  '🛣': [Road, STONE], '🗼': [RadioTower, CORAL], '⚓': [Anchor, SKY], '🚚': [Truck, ORANGE], '🤖': [Bot, SKY],
};

const KEYS = Object.keys(MAP).sort((a, b) => b.length - a.length);
const RE = new RegExp(`(${KEYS.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\uFE0F?`, 'gu');
const cache = new Map();
// 이모지 하나 → 색연필 그림 <svg> 문자열 (없는 이모지면 undefined)
export function emojiSvg(e) {
  const k = e.replace(/\uFE0F/g, '');
  if (!MAP[k]) return undefined;
  if (!cache.has(k)) cache.set(k, svg(MAP[k][0], k, MAP[k][1]));
  return cache.get(k);
}
// 이모지의 그림 모양만 (아이템 색으로 칠할 때: item-icons.js)
export const emojiNode = (e) => MAP[e.replace(/\uFE0F/g, '')]?.[0];
// 글자 속 이모지를 그림으로 (innerHTML 용 문자열)
// 이모지 하나 → 그림 (화면 글에 직접 넣을 때: `${ei('🔒')}`)
export const ei = (e) => emojiSvg(e) ?? e;
export const emojiHtml = (s) => String(s).replace(RE, (m) => emojiSvg(m) ?? m);

// ── canvas 용: 그림을 이미지로 미리 만들어 두고 fillText 대신 글자·그림을 섞어 그린다 ──
const INK = '#4a3b2a';
const imgs = new Map();
// 이모지 그림 이미지 (선 색 ink). 아직 다 안 만들어졌으면 complete 가 false
function emojiImg(e, ink = INK) {
  const k = `${e.replace(/\uFE0F/g, '')}|${ink}`;
  if (!imgs.has(k)) {
    const s = emojiSvg(e);
    if (!s) return null;
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
      s.replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" `).replace('aria-hidden="true">', `aria-hidden="true">${DEFS}`).replaceAll('currentColor', ink),
    )}`;
    imgs.set(k, img);
  }
  return imgs.get(k);
}
const hexInk = (c) => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) && c !== '#000000' ? c : INK);
const fontPx = (ctx) => Number(/(\d+(?:\.\d+)?)px/.exec(ctx.font)?.[1] ?? 16);
// 글자를 이모지 그림과 섞어 조각으로: [{ s, img }] (그림이 아직이면 글자 그대로)
function runs(ctx, text, pending) {
  const out = [];
  let last = 0;
  String(text).replace(RE, (m, _g, i) => {
    if (i > last) out.push({ s: text.slice(last, i) });
    const img = emojiImg(m, hexInk(ctx.fillStyle));
    if (img?.complete && img.naturalWidth) out.push({ img });
    else { out.push({ s: m }); if (img) pending?.push(img); }
    last = i + m.length;
    return m;
  });
  if (last < text.length) out.push({ s: text.slice(last) });
  return out;
}
const runW = (ctx, r, px) => (r.img ? px * 1.15 : ctx.measureText(r.s).width);
// measureText 대신: 이모지를 그림 크기로 친 글자 폭
export function emojiTextWidth(ctx, text) {
  const px = fontPx(ctx);
  return runs(ctx, text).reduce((w, r) => w + runW(ctx, r, px), 0);
}
// fillText 대신: 이모지는 색연필 그림으로 (textAlign·textBaseline 은 middle·center/left/right 기준)
// 그림이 아직 안 만들어졌으면 이번엔 이모지 글자로 그리고, 다 되면 redraw() 를 부른다 (한 번만 그리는 이름표·간판용)
export function fillTextEmoji(ctx, text, x, y, redraw) {
  RE.lastIndex = 0;
  if (!RE.test(text)) return ctx.fillText(text, x, y);
  const pending = [];
  const px = fontPx(ctx), rs = runs(ctx, text, pending);
  if (redraw && pending.length) Promise.all(pending.map((i) => i.decode().catch(() => {}))).then(redraw);
  const total = rs.reduce((w, r) => w + runW(ctx, r, px), 0);
  const align = ctx.textAlign;
  let cx = align === 'center' ? x - total / 2 : align === 'right' || align === 'end' ? x - total : x;
  const base = ctx.textBaseline;
  const mid = base === 'middle' ? y : base === 'top' || base === 'hanging' ? y + px / 2 : y - px * 0.35;
  ctx.save();
  ctx.textAlign = 'left';
  for (const r of rs) {
    const w = runW(ctx, r, px);
    if (r.img) ctx.drawImage(r.img, cx, mid - w / 2, w, w);
    else ctx.fillText(r.s, cx, y);
    cx += w;
  }
  ctx.restore();
}

// 화면에 들어오는 글자 속 이모지를 저절로 그림으로 바꾼다 (입력칸·선택지·글씨 그림(canvas)은 그대로)
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'OPTION', 'SELECT', 'TITLE', 'svg', 'CANVAS']);
const tpl = document.createElement('template');
function convertText(node) {
  const p = node.parentNode;
  if (!p || SKIP.has(p.nodeName) || p.closest?.('svg, [contenteditable], [data-no-emoji]')) return;
  RE.lastIndex = 0;
  if (!RE.test(node.data)) return;
  tpl.innerHTML = node.data.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]).replace(RE, (m) => emojiSvg(m) ?? m);
  p.replaceChild(tpl.content, node);
}
function convertTree(root) {
  if (root.nodeType === 3) return convertText(root);
  if (root.nodeType !== 1 || SKIP.has(root.nodeName)) return;
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const list = [];
  while (walk.nextNode()) list.push(walk.currentNode);
  list.forEach(convertText);
}
export function startEmojiIcons(root = document.body) {
  convertTree(root);
  new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.type === 'characterData') convertText(m.target);
      else m.addedNodes.forEach(convertTree);
    }
  }).observe(root, { childList: true, subtree: true, characterData: true });
}
