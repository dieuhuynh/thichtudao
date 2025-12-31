
import { generateInitialPrompt } from './initialPrompt';
// FIX: Corrected imported member name from generateNextTurnPrompt to generateContinuePrompt to match exports in continuePrompt.ts
import { generateContinuePrompt } from './continuePrompt'; 
import { generateWorldDetailsPrompt } from './generateWorldDetailsPrompt';
import { generateFanfictionWorldDetailsPrompt } from './generateFanfictionWorldDetailsPrompt';
import { generateSummarizePagePrompt } from './summarizePagePrompt';
import { generateCraftItemPrompt } from './craftItemPrompt';
import { generateCombatTurnPrompt } from './combatPrompt';
import { generateSummarizeCombatPrompt } from './summarizeCombatPrompt';
import { generateDefeatConsequencePrompt } from './defeatConsequencePrompt';
import { generateVictoryConsequencePrompt } from './victoryConsequencePrompt';
import { generateNonCombatDefeatConsequencePrompt } from './nonCombatDefeatConsequencePrompt';
import { generateAuctionDataPrompt } from './generateAuctionDataPrompt';
import { runAuctionTurnPrompt } from './runAuctionTurnPrompt';
import { generateEconomyLocationsPrompt } from './generateEconomyLocationsPrompt';
import { generateGeneralSubLocationsPrompt } from './generateGeneralSubLocationsPrompt';
import { runAuctioneerCallPrompt } from './runAuctioneerCallPrompt';
import { generateFindLocationPrompt } from './findLocationPrompt';
import { generateCultivationSessionPrompt } from './cultivationPrompt';
import { generateCompanionInteractionPrompt } from './companionInteractionPrompt';
import { generatePrisonerInteractionPrompt } from './prisonerInteractionPrompt';
import { generateSummarizeCompanionInteractionPrompt } from './summarizeCompanionInteractionPrompt';
import { generateSummarizePrisonerInteractionPrompt } from './summarizePrisonerInteractionPrompt';
import { generateRestockVendorPrompt } from './restockVendorPrompt';
import { generateContinuePrisonPrompt } from './continueprisonPrompt';
import { generateSlaveAuctionDataPrompt } from './generateSlaveAuctionDataPrompt';
import { runSlaveAuctionTurnPrompt } from './runSlaveAuctionTurnPrompt';
import { runSlaveAuctioneerCallPrompt } from './runSlaveAuctioneerCallPrompt';
import { generateCompletionPrompt } from './completeWorldDetailsPrompt';
import { generateTravelPrompt } from './travelPrompt'; 
import { generateSummarizeChapterPrompt } from './summarizeChapterPrompt';
import { generateChallengeContextPrompt } from './challengeContextPrompt';
import { assignNpcToFactionPrompt } from './assignNpcFactionPrompt';
import { generateFactionEventPrompt } from './generateFactionEventPrompt';
import { generateWorldEnvironmentEventPrompt } from './generateWorldEnvironmentEventPrompt';
import { generateWorldEventPrompt } from './generateWorldEventPrompt';
import { generateDungeonPrompt } from './dungeonPrompt';
import { generateTimeSkipSummaryPrompt } from './timeSkipSummaryPrompt';
import { generateSummarizeCultivationPrompt } from './summarizeCultivationPrompt';

// Export Constants
export * from './loinhacprompt';
export * from './loinhacprompt2'; // NEW EXPORT

export const PROMPT_FUNCTIONS = {
  initial: generateInitialPrompt,
  // FIX: Replaced 'require' with the correctly imported 'generateContinuePrompt' to resolve 'require' is not defined error and use the available export.
  continue: (knowledgeBase: any, playerAction: any, inputType: any, responseLength: any, currentPageMessagesLog: any, previousPageSummaries: any, lastNarrationFromPreviousPage: any, retrievedContext: any, perspectiveMode: any) => {
      // Logic for selecting prompt function based on special status is handled in geminiService
      // but the base function is usually generateContinuePrompt.
      return generateContinuePrompt(knowledgeBase, playerAction, inputType, responseLength, currentPageMessagesLog, previousPageSummaries, lastNarrationFromPreviousPage, retrievedContext, perspectiveMode);
  },
  generateWorldDetails: generateWorldDetailsPrompt,
  generateFanfictionWorldDetails: generateFanfictionWorldDetailsPrompt,
  summarizePage: generateSummarizePagePrompt,
  craftItem: generateCraftItemPrompt,
  combatTurn: generateCombatTurnPrompt,
  summarizeCombat: generateSummarizeCombatPrompt,
  generateDefeatConsequence: generateDefeatConsequencePrompt,
  generateVictoryConsequence: generateVictoryConsequencePrompt,
  generateNonCombatDefeatConsequence: generateNonCombatDefeatConsequencePrompt,
  generateAuctionData: generateAuctionDataPrompt,
  runAuctionTurn: runAuctionTurnPrompt,
  runAuctioneerCall: runAuctioneerCallPrompt,
  generateEconomyLocations: generateEconomyLocationsPrompt,
  generateGeneralSubLocations: generateGeneralSubLocationsPrompt,
  findLocation: generateFindLocationPrompt,
  cultivationSession: generateCultivationSessionPrompt,
  summarizeCultivationSession: generateSummarizeCultivationPrompt,
  companionInteraction: generateCompanionInteractionPrompt,
  prisonerInteraction: generatePrisonerInteractionPrompt,
  summarizeCompanionInteraction: generateSummarizeCompanionInteractionPrompt,
  summarizePrisonerInteraction: generateSummarizePrisonerInteractionPrompt,
  restockVendor: generateRestockVendorPrompt,
  continuePrison: generateContinuePrisonPrompt,
  generateSlaveAuctionData: generateSlaveAuctionDataPrompt, 
  runSlaveAuctionTurn: runSlaveAuctionTurnPrompt, 
  runSlaveAuctioneerCall: runSlaveAuctioneerCallPrompt, 
  completeWorldDetails: generateCompletionPrompt,
  travel: generateTravelPrompt, 
  summarizeChapter: generateSummarizeChapterPrompt,
  challengeContext: generateChallengeContextPrompt,
  assignNpcToFaction: assignNpcToFactionPrompt,
  generateFactionEvent: generateFactionEventPrompt,
  generateWorldEnvironmentEvent: generateWorldEnvironmentEventPrompt,
  generateWorldEvent: generateWorldEventPrompt,
  dungeon: generateDungeonPrompt,
  timeSkipSummary: generateTimeSkipSummaryPrompt,
};

export type PromptFunctionsType = typeof PROMPT_FUNCTIONS;
