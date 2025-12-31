
import { HarmBlockThreshold, HarmCategory } from "@google/genai";
import * as GameTemplates from './templates';

export enum GameScreen {
  Initial = 'Initial',
  GameSetup = 'GameSetup',
  Gameplay = 'Gameplay',
  Equipment = 'Equipment',
  CompanionEquipment = 'CompanionEquipment',
  Crafting = 'Crafting',
  Map = 'Map',
  Auction = 'Auction',
  SlaveAuction = 'SlaveAuction',
  Combat = 'Combat',
  Cultivation = 'Cultivation',
  CompanionManagement = 'CompanionManagement',
  PrisonerManagement = 'PrisonerManagement',
  Prompts = 'Prompts',
  ApiSettings = 'ApiSettings',
  LoadGameSelection = 'LoadGameSelection',
  StorageSettings = 'StorageSettings',
  ImportExport = 'ImportExport',
}

export interface BatchSummaryRequestItem {
    id: string;
    name: string;
    oldDesc: string;
    newDesc: string;
    type: 'npc' | 'wife' | 'slave' | 'prisoner' | 'master';
}

export type PlayerActionInputType = 'action' | 'story';
export type ResponseLength = 'extra-short' | 'short' | 'default' | 'medium' | 'long';
export type GenreType = "Tu Tiên (Mặc định)" | "Kiếm Hiệp" | "Huyền Huyễn" | "Khoa Huyễn" | "Đô Thị" | "Võng Du" | "Dị Giới" | "Mạt Thế" | "Phương Tây Fantasy" | "Kinh Dị/Tâm Linh" | "Lịch Sử/Quân Sự" | "Cung Đấu/Gia Đấu" | "Khác (Tự định nghĩa)";
export type CustomGenreType = "Khác (Tự định nghĩa)";
export const GENRE_VALUES_FOR_TYPE = ["Tu Tiên (Mặc định)", "Kiếm Hiệp", "Huyền Huyễn", "Khoa Huyễn", "Đô Thị", "Võng Du", "Dị Giới", "Mạt Thế", "Phương Tây Fantasy", "Kinh Dị/Tâm Linh", "Lịch Sử/Quân Sự", "Cung Đấu/Gia Đấu", "Khác (Tự định nghĩa)"] as const;

export type ViolenceLevel = 'Nhẹ Nhàng' | 'Thực Tế' | 'Cực Đoan';
export type StoryTone = 'Tích Cực' | 'Trung Tính' | 'Đen Tối' | 'Dâm Dục' | 'Hoang Dâm' | 'Dâm Loạn';
export type NsfwDescriptionStyle = 'Hoa Mỹ' | 'Trần Tục' | 'Gợi Cảm' | 'Mạnh Bạo (BDSM)';

export type TuChatTier = "Phế Phẩm" | "Hạ Đẳng" | "Trung Đẳng" | "Thượng Đẳng" | "Cực Phẩm" | "Tiên Phẩm" | "Thần Phẩm";
export const TU_CHAT_TIERS: TuChatTier[] = ["Phế Phẩm", "Hạ Đẳng", "Trung Đẳng", "Thượng Đẳng", "Cực Phẩm", "Tiên Phẩm", "Thần Phẩm"];
export const DIALOGUE_MARKER = '##';

export type AvatarGenerationEngine = 'imagen-4.0-generate-001' | 'gemini-2.5-flash-image';

export interface SafetySetting {
  category: HarmCategory;
  threshold: HarmBlockThreshold;
}

export interface OfflineCombatAiConfig {
    // Shared setting
    aiLogicMode: 'simple' | 'advanced';

    // Settings for 'simple' mode
    simpleEnemyTargetPriority: 'lowestHpPercent' | 'highestAtk' | 'player' | 'ally' | 'random';
    simpleAllyTactic: 'fullAttack' | 'defensive' | 'balanced' | 'conserve';

    // Settings for 'advanced' mode
    advancedEnemyTargetPriority: 'lowestHpPercent' | 'highestAtk' | 'player' | 'ally' | 'random';
    advancedEnemyActionPriority: 'aggressive' | 'smart' | 'cautious' | 'basic';
    advancedAllyTargetPriority: 'followPlayer' | 'lowestHp' | 'highestAtk' | 'free';
    advancedAllySupportPriority: 'heal75' | 'heal50' | 'heal25' | 'focusBuff';
}

export interface ApiConfig {
  userApiKeys: string[];
  model: string;
  economyModel: string;
  combatModel: string;
  safetySettings: SafetySetting[];
  autoGenerateNpcAvatars: boolean;
  avatarGenerationEngine: AvatarGenerationEngine;
  ragTopK: number;
  perspectiveMode: 'firstPerson' | 'thirdPersonOmniscient';
  offlineCombatAiConfig: OfflineCombatAiConfig;
}

export interface StorageSettings {
  storageType: 'local';
}

export type StorageType = 'local';

export interface WorldDate {
  day: number;
  month: number;
  year: number;
  timeOfDay: 'Sáng' | 'Chiều' | 'Đêm';
}

export interface RaceCultivationSystem {
  id: string;
  raceName: string;
  realmSystem: string;
}

export interface WorldSettings {
  saveGameName: string;
  theme: string;
  settingDescription: string;
  writingStyle: string;
  difficulty: string;
  currencyName: string;
  playerName: string;
  playerGender: 'Nam' | 'Nữ' | 'Khác';
  playerRace: string;
  playerPersonality: string;
  playerBackstory: string;
  playerGoal: string;
  playerStartingTraits: string;
  playerStartingLocationType: string;
  playerSpiritualRoot?: string;
  playerSpecialPhysique?: string;
  playerThoNguyen?: number;
  playerMaxThoNguyen?: number;
  startingCurrency: number;
  startingSkills: StartingSkill[];
  startingItems: StartingItem[];
  startingNPCs: StartingNPC[];
  startingYeuThu: StartingYeuThu[];
  startingLore: StartingLore[];
  startingLocations: StartingLocation[];
  startingFactions: StartingFaction[];
  nsfwMode: boolean;
  nsfwDescriptionStyle?: NsfwDescriptionStyle;
  violenceLevel?: ViolenceLevel;
  storyTone?: StoryTone;
  originalStorySummary?: string;
  genre: GenreType;
  customGenreName?: string;
  isCultivationEnabled: boolean;
  raceCultivationSystems: RaceCultivationSystem[];
  yeuThuRealmSystem?: string;
  canhGioiKhoiDau: string;
  startingDate: WorldDate;
  playerAvatarUrl?: string;
  useCauseAndEffectScenario?: boolean;
  causeAndEffectNpcCount?: number;
  storyMode?: 'worldSimulator' | 'focusedStoryteller';
}

export type EquipmentSlotId = 'mainWeapon' | 'offHandWeapon' | 'head' | 'body' | 'hands' | 'legs' | 'artifact' | 'pet' | 'accessory1' | 'accessory2';

export interface PlayerSpecialStatus {
    type: 'prisoner' | 'slave';
    ownerName: string;
    willpower: number;
    resistance: number;
    obedience: number;
    fear: number;
    trust: number;
}

export interface StatusEffect {
    id: string;
    name: string;
    description: string;
    type: 'buff' | 'debuff' | 'neutral';
    durationTurns: number;
    statModifiers: Partial<PlayerStats>;
    specialEffects: string[];
    source?: string;
    icon?: string;
}

export interface PlayerStats {
    baseMaxSinhLuc: number;
    baseMaxLinhLuc: number;
    baseSucTanCong: number;
    baseMaxKinhNghiem: number;
    sinhLuc: number;
    maxSinhLuc: number;
    linhLuc: number;
    maxLinhLuc: number;
    sucTanCong: number;
    kinhNghiem: number;
    maxKinhNghiem: number;
    realm: string;
    currency: number;
    isInCombat: boolean;
    turn: number;
    hieuUngBinhCanh: boolean;
    activeStatusEffects: StatusEffect[];
    spiritualRoot?: string;
    specialPhysique?: string;
    professions: { type: string; level: number; exp: number; maxExp: number }[];
    thoNguyen?: number;
    maxThoNguyen?: number;
    playerSpecialStatus?: PlayerSpecialStatus | null;
    defeatCount?: number;
    tuChat?: TuChatTier;
    blackFlashCombo?: number;
    blackFlashMissCount?: number; // NEW: Số lượt liên tiếp hụt khi đủ điều kiện
    consecutiveSexCount: number; // NEW
}

// Re-exporting these so they can be used as types
export type EquipmentTypeValues = GameTemplates.EquipmentTypeValues;
export type ItemCategoryValues = GameTemplates.ItemCategoryValues;
export type CongPhapType = GameTemplates.CongPhapType;
export type CongPhapGrade = GameTemplates.CongPhapGrade;
export type LinhKiCategory = GameTemplates.LinhKiCategory;
export type LinhKiActivationType = GameTemplates.LinhKiActivationType;
export type ProfessionType = GameTemplates.ProfessionType;
export type ProfessionGrade = GameTemplates.ProfessionGrade;
export type SkillTypeValues = GameTemplates.SkillTypeValues; // Export this

export interface StartingSkill {
    name: string;
    description: string;
    skillType?: GameTemplates.SkillTypeValues;
    baseDamage?: number;
    baseHealing?: number;
    damageMultiplier?: number;
    healingMultiplier?: number;
    manaCost?: number;
    cooldown?: number;
    specialEffects?: string;
    congPhapDetails?: { type: CongPhapType; grade: CongPhapGrade; weaponFocus?: string };
    linhKiDetails?: { category: LinhKiCategory; activation: LinhKiActivationType };
    professionDetails?: { type: ProfessionType; grade: ProfessionGrade; skillDescription?: string };
    camThuatDetails?: { sideEffects?: string };
    thanThongDetails?: {};
}

export interface StartingItem {
    name: string;
    description: string;
    quantity: number;
    category: GameTemplates.ItemCategoryValues;
    rarity?: GameTemplates.EquipmentRarity;
    value?: number;
    itemRealm?: string;
    aiPreliminaryType?: string;
    equipmentDetails?: { 
        type?: GameTemplates.EquipmentTypeValues; 
        slot?: string; 
        uniqueEffectsString?: string; 
        statBonusesString?: string; 
        statBonuses?: Record<string, number>;
        uniqueEffects?: string[];
    };
    potionDetails?: { type?: GameTemplates.PotionTypeValues; effectsString?: string; durationTurns?: number; cooldownTurns?: number };
    materialDetails?: { type?: GameTemplates.MaterialTypeValues };
    questItemDetails?: { questIdAssociated?: string };
    miscDetails?: { usable?: boolean; consumable?: boolean };
    congPhapDetails?: { congPhapType?: CongPhapType; expBonusPercentage?: number };
    linhKiDetails?: { skillToLearnJSON?: string };
    professionSkillBookDetails?: { professionToLearn?: ProfessionType };
    professionToolDetails?: { professionRequired?: ProfessionType };
}

export interface StartingNPC {
    name: string;
    personality: string;
    initialAffinity: number;
    details: string;
    gender: 'Nam' | 'Nữ' | 'Khác' | 'Không rõ';
    race?: string;
    realm?: string;
    tuChat?: TuChatTier;
    avatarUrl?: string;
    relationshipToPlayer?: string;
    spiritualRoot?: string;
    specialPhysique?: string;
    thoNguyen?: number;
    maxThoNguyen?: number;
}

export interface StartingYeuThu {
    name: string;
    species: string;
    description: string;
    isHostile: boolean;
    realm?: string;
}

export interface StartingLore {
    title: string;
    content: string;
}

export interface StartingLocation {
    name: string;
    description: string;
    isSafeZone?: boolean;
    regionId?: string;
    mapX?: number;
    mapY?: number;
    locationType?: GameTemplates.LocationTypeValues;
}

export interface StartingFaction {
    name: string;
    description: string;
    alignment: GameTemplates.FactionAlignmentValues;
    initialPlayerReputation: number;
}

export interface GeneratedWorldElements {
    startingSkills: StartingSkill[];
    startingItems: StartingItem[];
    startingNPCs: StartingNPC[];
    startingYeuThu: StartingYeuThu[];
    startingLore: StartingLore[];
    startingLocations: StartingLocation[];
    startingFactions: StartingFaction[];
    raceCultivationSystems: RaceCultivationSystem[];
    yeuThuRealmSystem?: string;
    genre?: GenreType;
    isCultivationEnabled?: boolean;
    nsfwDescriptionStyle?: NsfwDescriptionStyle;
    violenceLevel?: ViolenceLevel;
    storyTone?: StoryTone;
    originalStorySummary?: string;
    playerName?: string;
    playerGender?: 'Nam' | 'Nữ' | 'Khác';
    playerRace?: string;
    playerPersonality?: string;
    playerBackstory?: string;
    playerGoal?: string;
    playerStartingTraits?: string;
    playerAvatarUrl?: string;
    worldTheme?: string;
    worldSettingDescription?: string;
    worldWritingStyle?: string;
    currencyName?: string;
    canhGioiKhoiDau?: string;
    customGenreName?: string;
    startingDate?: WorldDate;
    playerSpiritualRoot?: string;
    playerSpecialPhysique?: string;
    playerThoNguyen?: number;
    playerMaxThoNguyen?: number;
    startingCurrency?: number;
}

export interface NpcRelationship {
    targetId: string;
    targetName: string;
    type: string; 
    note?: string;
}

export interface PersonBase {
    id: string;
    name: string;
    title?: string;
    gender?: 'Nam' | 'Nữ' | 'Khác' | 'Không rõ';
    race?: string;
    description: string;
    history?: string[]; 
    affinity: number; 
    avatarUrl?: string;
    realm?: string;
    tuChat?: TuChatTier;
    spiritualRoot?: string;
    specialPhysique?: string;
    stats?: Partial<PlayerStats>;
    personalityTraits?: string[];
    isBinhCanh?: boolean;
    binhCanhCounter?: number;
    isFollowingPlayer?: boolean;
    locationId?: string;
    relationships?: NpcRelationship[]; 
    lastInteractedTurn?: number; 
}

export type Item = GameTemplates.InventoryItem;
export type Skill = GameTemplates.SkillTemplate;
export type NPC = GameTemplates.NPCTemplate;
export type YeuThu = GameTemplates.YeuThuTemplate;
export type GameLocation = GameTemplates.LocationTemplate;
export type Faction = GameTemplates.FactionTemplate;

export interface QuestObjective {
    id: string;
    text: string;
    completed: boolean;
}

export interface Quest {
    id: string;
    title: string;
    description: string;
    status: 'active' | 'completed' | 'failed';
    objectives: QuestObjective[];
    rewardText?: string;
    punishmentText?: string;
    duration?: number;
    deadlineTurn?: number;
}

export interface WorldLoreEntry {
    id: string;
    title: string;
    content: string;
}

export interface Companion extends PersonBase {
    hp: number;
    maxHp: number;
    mana: number;
    maxMana: number;
    atk: number;
}

export interface ComplexCompanionBase extends PersonBase {
    willpower: number;
    obedience: number;
    skills: Skill[];
    equippedItems: Record<EquipmentSlotId, string | null>;
}

export interface Wife extends ComplexCompanionBase {
    entityType: 'wife';
}

export interface Slave extends ComplexCompanionBase {
    entityType: 'slave';
    value?: number;
}

export interface Prisoner extends ComplexCompanionBase {
    entityType: 'prisoner';
    resistance: number;
}

export interface Master extends PersonBase {
    mood: 'Vui Vẻ' | 'Hài Lòng' | 'Bình Thường' | 'Bực Bội' | 'Giận Dữ' | 'Nghi Ngờ';
    needs: { 'Dục Vọng'?: number; 'Tham Vọng'?: number; 'An Toàn'?: number; 'Giải Trí'?: number };
    currentGoal: string;
    favor: number;
}

export type AuctionItem = Item & {
    startingPrice: number;
    currentBid: number;
    buyoutPrice: number;
    highestBidderId?: string;
    ownerId?: string;
}

export interface AuctionSlave extends Slave {
    startingPrice: number;
    currentBid: number;
    buyoutPrice: number;
    highestBidderId?: string;
    ownerId?: string;
}

export interface AuctionNPC {
    id: string;
    name: string;
    realm: string;
    currency: number;
}

export interface AuctionCommentaryEntry {
    id: string;
    text: string;
    timestamp: number;
}

export interface AuctionState {
    isOpen: boolean;
    items: (AuctionItem | AuctionSlave)[];
    auctionNPCs: AuctionNPC[];
    currentItemIndex: number;
    auctioneerCommentary: AuctionCommentaryEntry[];
    lastBidTime: number;
    auctioneerCallCount: number;
    locationId: string;
}

export interface DungeonCrawlState {
    isActive: boolean;
    dungeonLocationId: string;
    dungeonName: string;
    stage: 'setup' | 'entry' | 'puzzle' | 'reunion' | 'boss' | 'report';
    startTurn: number;
    objective: string;
}

export interface HuntedState {
    isActive: boolean;
    reason: string;
    lastAttackTurn: number;
}

export interface ActiveWorldEvent {
    id: string;
    type: 'DUNGEON_APPEAR'; 
    startTurn: number;
    description: string;
    locationName: string;
    hasTriggeredCutscene: boolean;
    hasTriggeredInvitation: boolean;
}

export interface CoreMemory {
    id: string;
    text: string;
    strength: number;
    turn: number;
    entityId: string;
}

export interface Milestone {
    id: string;
    description: string;
    turn: number;
}

export interface Chapter {
    id: string;
    title: string;
    objective: string;
}

export interface MainQuest {
    title: string;
    chapters: Chapter[];
    currentChapterId: string;
}

export interface VectorMetadata {
    entityId: string;
    entityType: 'npc' | 'item' | 'skill' | 'lore' | 'location' | 'quest' | 'faction' | 'yeuThu' | 'master' | 'wife' | 'slave' | 'prisoner';
    text: string;
}

export interface VectorStore {
    vectors: number[][];
    metadata: VectorMetadata[];
}

export type CombatMode = 'online' | 'offline';

export type AiRole = 'user' | 'model' | 'system';

export interface AiContextEntry {
    role: AiRole;
    text: string;
}

export interface RetrievalResult {
    text: string;
    score: number;
    metadata?: VectorMetadata;
}

export interface KnowledgeBase {
    playerStats: PlayerStats;
    inventory: Item[];
    equippedItems: Record<EquipmentSlotId, string | null>;
    playerSkills: Skill[];
    allQuests: Quest[];
    discoveredNPCs: NPC[];
    discoveredYeuThu: YeuThu[];
    discoveredLocations: GameLocation[];
    discoveredFactions: Faction[];
    realmProgressionList: string[];
    currentRealmBaseStats: Record<string, RealmBaseStatDefinition>;
    worldConfig: WorldSettings | null;
    companions: Companion[];
    worldLore: WorldLoreEntry[];
    worldDate: WorldDate;
    pageSummaries: Record<number, string>;
    currentPageHistory: number[];
    lastSummarizedTurn: number;
    turnHistory: TurnHistoryEntry[];
    autoSaveTurnCounter: number;
    currentAutoSaveSlotIndex: number;
    autoSaveSlotIds: (string | null)[];
    manualSaveId: string | null;
    manualSaveName: string | null;
    playerAvatarData?: string;
    discoveredRegions: Region[];
    currentLocationId?: string;
    auctionState: AuctionState | null;
    slaveAuctionState: AuctionState | null;
    pendingCombat: { opponentIds: string[]; surrenderedNpcIds: string[]; isDungeonBossFight?: boolean } | null;
    postCombatState: CombatEndPayload | null;
    userPrompts: string[];
    pendingBreakthrough: { targetRealm: string; requirements: string } | null;
    prisoners: Prisoner[];
    wives: Wife[];
    slaves: Slave[];
    combatCompanionIds: string[];
    master: Master | null;
    ragVectorStore: VectorStore;
    interactionHistory: string[];
    dungeonCrawlState: DungeonCrawlState | null;
    huntedState: HuntedState | null;
    activeWorldEvent: ActiveWorldEvent | null; 
    combatMode: CombatMode;
    coreMemories: CoreMemory[];
    mainQuest: MainQuest | null;
    milestones: Record<string, Milestone>;
    worldRealmBase: string;
    
    // 2. Trí nhớ ngắn hạn (Short-term Context) - Matches "currentTurnLog" in design
    currentTurnLog: AiContextEntry[];
}

export interface GameMessage {
    id: string;
    type: 'narration' | 'player_action' | 'system' | 'error' | 'page_summary' | 'event_summary';
    content: string;
    timestamp: number;
    choices?: AiChoice[];
    isPlayerInput?: boolean;
    turnNumber: number;
}

export interface AiChoice {
    text: string;
}

export interface ParsedAiResponse {
    narration: string;
    choices: AiChoice[];
    tags: string[];
    systemMessage?: string;
}

export interface SaveGameData {
    id?: string | number;
    name: string;
    timestamp: string | Date;
    knowledgeBase: KnowledgeBase;
    gameMessages: GameMessage[];
    appVersion: string;
}

export interface SaveGameMeta {
    id: string;
    name: string;
    timestamp: Date;
    size?: number;
}

export interface TurnHistoryEntry {
    turnNumber: number;
    type: 'keyframe' | 'delta';
    knowledgeBaseSnapshot?: KnowledgeBase;
    gameMessagesSnapshot?: GameMessage[];
    knowledgeBaseDelta?: any[]; 
    gameMessagesDelta?: any[];
}

export interface StyleSettingProperty {
    fontFamily?: string;
    fontSize?: string;
    textColor?: string;
    backgroundColor?: string;
}

export type TurnResponseMode = 'standard' | 'streaming' | 'optimistic';

export interface StyleSettings {
    uiScale?: number;
    narration: StyleSettingProperty;
    playerAction: StyleSettingProperty;
    choiceButton: StyleSettingProperty;
    keywordHighlight: StyleSettingProperty;
    dialogueHighlight: StyleSettingProperty;
    turnResponseMode?: TurnResponseMode;
}

export interface EquipmentSlotConfig {
    id: EquipmentSlotId;
    labelKey: keyof typeof import('./constants/translations').VIETNAMESE_TRANSLATIONS;
    accepts: GameTemplates.EquipmentTypeValues[];
}

export interface FindLocationParams {
    locationTypes: GameTemplates.LocationTypeValues[];
    isSafeZone: boolean | null;
    keywords: string;
    searchMethod: SearchMethod;
}

export type SearchMethod = "Hỏi Thăm Dân Địa Phương" | "Tra Cứu Cổ Tịch / Bản Đồ Cũ" | "Dùng Thần Thức / Linh Cảm" | "Đi Lang Thang Vô Định";
export const SEARCH_METHODS: SearchMethod[] = ["Hỏi Thăm Dân Địa Phương", "Tra Cứu Cổ Tịch / Bản Đồ Cũ", "Dùng Thần Thức / Linh Cảm", "Đi Lang Thang Vô Định"];

export interface CombatEndPayload {
    outcome: 'victory' | 'defeat' | 'escaped' | 'surrendered';
    summary: string;
    finalPlayerState: PlayerStats;
    dispositions: CombatDispositionMap;
    opponentIds: string[];
    finalInventory?: Item[];
    finalAlliesStatus?: { id: string, hp: number, mp: number }[];
    finalOpponentsStatus?: { id: string, hp: number, mp: number }[];
}

export type CombatDisposition = 'kill' | 'capture' | 'release';
export type CombatDispositionMap = Record<string, CombatDisposition>;

export type ProficiencyTier = "Sơ Nhập" | "Tiểu Thành" | "Đại Thành" | "Viên Mãn" | "Xuất Thần Nhập Hóa";
export const PROFICIENCY_TIERS: ProficiencyTier[] = ["Sơ Nhập", "Tiểu Thành", "Đại Thành", "Viên Mãn", "Xuất Thần Nhập Hóa"];

export type PlayerStartingLocationType = "Ngẫu nhiên" | "Nơi An Toàn (Thành thị, Làng mạc)" | "Vùng Hoang Dã (Rừng, Núi)" | "Địa Điểm Bí Ẩn (Hang động, Tàn tích)";
export const STARTING_LOCATION_TYPES: PlayerStartingLocationType[] = ["Ngẫu nhiên", "Nơi An Toàn (Thành thị, Làng mạc)", "Vùng Hoang Dã (Rừng, Núi)", "Địa Điểm Bí Ẩn (Hang động, Tàn tích)"];

export interface Region {
    id: string;
    name: string;
    description: string;
}

export interface LocationConnection {
    targetLocationId: string;
    travelTimeTurns?: number;
    description?: string;
    isDiscovered: boolean;
}

export interface RealmBaseStatDefinition {
    hpBase: number;
    hpInc: number;
    mpBase: number;
    mpInc: number;
    atkBase: number;
    atkInc: number;
    expBase: number;
    expInc: number;
}

export type OfflineCombatEffectType = 'DAMAGE_HP' | 'HEAL_HP' | 'HEAL_MP' | 'REVIVE' | 'APPLY_STATUS' | 'DRAIN_HP' | 'CURE_STATUS' | 'STAT_DEBUFF';
export type OfflineCombatTarget = 'single_enemy' | 'all_enemies' | 'self' | 'single_ally' | 'all_allies' | 'single_dead_ally' | 'lowest_hp_ally';
export type OfflineCombatElement = 'fire' | 'ice' | 'thunder' | 'water' | 'holy' | 'dark';
export type OfflineCombatStatus = 'POISON' | 'BLIND' | 'SILENCE' | 'HASTE' | 'PROTECT' | 'SHELL' | 'SLOW' | 'SLEEP' | 'COUNTER_COOLDOWN' | 'COUNTER_SHIELD' | 'STUN';

export interface OfflineCombatEffect {
    type: OfflineCombatEffectType;
    target: OfflineCombatTarget;
    basePower?: number; // for damage/heal
    value?: number; // for fixed value items
    percentage?: number; // for revive/buffs
    element?: OfflineCombatElement;
    status?: OfflineCombatStatus;
    duration?: number;
    statuses?: OfflineCombatStatus[]; // for CURE_STATUS
    stat?: keyof PlayerStats; // for STAT_DEBUFF
}

export interface OfflineCombatItem {
    name: string;
    description: string;
    effect: OfflineCombatEffect;
}

export interface OfflineCombatSkill {
    name: string;
    description: string;
    mpCost: number;
    effect: OfflineCombatEffect;
}

export interface StructuredEffect {
    description: string;
}

export type Combatant = (NPC & { entityType: 'npc' }) | (YeuThu & { entityType: 'yeuThu' }) | (PlayerStats & { entityType: 'player'; id: 'player'; name: string; }) | (Wife & { entityType: 'wife' }) | (Slave & { entityType: 'slave' }) | (Prisoner & { entityType: 'prisoner' });
export type DefeatedEntity = (NPC & { entityType: 'npc' }) | (YeuThu & { entityType: 'yeuThu' });

export interface UIState {
    pendingCombatNoticeHidden: boolean;
    isChallengeModalOpen: boolean;
}

export interface StreamingMessageState {
  id: string;
  type: 'narration';
  content: string;
  timestamp: number;
  turnNumber: number;
}
