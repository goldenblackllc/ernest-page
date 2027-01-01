"use client";

import React, { useEffect, useRef, useState } from "react";
import { RefreshCcw, AlertTriangle, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { updateCharacterProfile } from "@/lib/firebase/character";
import { useAuth } from "@/context/AuthContext";
import { useTranslations, useLocale } from 'next-intl';
import { useAudioMute } from "@/context/AudioMuteContext";
import type { SessionRouting } from "@/types/chat";
import type { CharacterProfile } from "@/types/character";
import { useCharacterNow } from "@/hooks/useCharacterNow";
import { useMirrorSession, MAX_EXCHANGES, MAX_SESSION_HOURS } from "@/hooks/useMirrorSession";
import { MAX_MESSAGE_CHARS } from "@functions/lib/access/sessionAccess";
import { useVisualViewport } from "@/hooks/useVisualViewport";
import { useCharacterTTS } from "@/hooks/useCharacterTTS";
import { MirrorHeader } from "@/components/mirror/MirrorHeader";
import { CharacterNowSheet } from "@/components/mirror/CharacterNowSheet";
import { MirrorMessageList } from "@/components/mirror/MirrorMessageList";
import { RoutingMenu } from "@/components/mirror/RoutingMenu";
import { MirrorInputBar } from "@/components/mirror/MirrorInputBar";

interface MirrorChatProps {
    isOpen: boolean;
    onClose: () => void;
    profile: CharacterProfile | null;
    uid: string;
    initialContext?: string | null;
    defaultPostRouting?: SessionRouting;
}

export function MirrorChat({ isOpen, onClose, profile, uid, initialContext, defaultPostRouting }: MirrorChatProps) {
    const { user: authUser } = useAuth();
    const t = useTranslations();
    const locale = useLocale();
    const { suppressAutoPlay, unsuppressAutoPlay } = useAudioMute();

    // Suppress feed auto-play while MirrorChat is open
    useEffect(() => {
        if (isOpen) {
            suppressAutoPlay();
        } else {
            unsuppressAutoPlay();
        }
    }, [isOpen, suppressAutoPlay, unsuppressAutoPlay]);
    const [input, setInput] = useState("");
    const [isRoutingOpen, setIsRoutingOpen] = useState(false);

    // Layout measurement — three-zone keyboard-safe layout
    const headerRef = useRef<HTMLDivElement>(null);
    const inputZoneRef = useRef<HTMLDivElement>(null);
    const [headerHeight, setHeaderHeight] = useState(88);
    const [inputZoneHeight, setInputZoneHeight] = useState(80);

    useEffect(() => {
        if (!isOpen) return;
        const ro = new ResizeObserver(() => {
            if (headerRef.current) setHeaderHeight(headerRef.current.offsetHeight);
            if (inputZoneRef.current) setInputZoneHeight(inputZoneRef.current.offsetHeight);
        });
        if (headerRef.current) ro.observe(headerRef.current);
        if (inputZoneRef.current) ro.observe(inputZoneRef.current);
        // Initial measurement
        if (headerRef.current) setHeaderHeight(headerRef.current.offsetHeight);
        if (inputZoneRef.current) setInputZoneHeight(inputZoneRef.current.offsetHeight);
        return () => ro.disconnect();
    }, [isOpen]);
    const [sessionRouting, setSessionRouting] = useState<SessionRouting>(
        defaultPostRouting || 'private'
    );
    const hasManuallySetRouting = useRef(false);

    // Sync sessionRouting when defaultPostRouting prop changes (unless user manually overrode)
    useEffect(() => {
        if (!hasManuallySetRouting.current && defaultPostRouting) {
            setSessionRouting(defaultPostRouting);
        }
    }, [defaultPostRouting]);

    const session = useMirrorSession({ uid, isOpen, authUser, locale, initialContext, sessionRouting, onClose });
    const { messages, isLoading, isSessionLimited } = session;

    // Prevent background scrolling when chamber is active (no body jump)
    useEffect(() => {
        if (isOpen) {
            const scrollY = window.scrollY;
            document.body.style.position = 'fixed';
            document.body.style.top = `-${scrollY}px`;
            document.body.style.width = '100%';
        } else {
            const scrollY = Math.abs(parseInt(document.body.style.top || '0', 10));
            document.body.style.position = '';
            document.body.style.top = '';
            document.body.style.width = '';
            window.scrollTo(0, scrollY);
        }
        return () => {
            const scrollY = Math.abs(parseInt(document.body.style.top || '0', 10));
            document.body.style.position = '';
            document.body.style.top = '';
            document.body.style.width = '';
            window.scrollTo(0, scrollY);
        };
    }, [isOpen]);

    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const { keyboardOffset, viewportTop } = useVisualViewport(isOpen);

    // ═══ CHARACTER VOICE (TTS) ═══
    const voiceId = profile?.voice?.id || null;
    const tts = useCharacterTTS({ isOpen, authUser, voiceId, sessionId: session.sessionId, messages, isLoading });

    const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        setInput(e.target.value);
        autoResizeTextarea(e.target);
    };

    const autoResizeTextarea = (el: HTMLTextAreaElement) => {
        el.style.height = 'auto';
        el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
    };

    // The server refuses longer messages; say so before sending, and keep the text
    const messageChars = input.trim().length;
    const isMessageTooLong = messageChars > MAX_MESSAGE_CHARS;

    const handleSubmit = async () => {
        const text = input.trim();
        if (!text || isMessageTooLong || isLoading || isSessionLimited) return;

        // Unlock audio while the tap still counts as a user gesture
        tts.prepareAudioForReply();
        tts.expectVoiceReply();

        setInput("");
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
        }

        // Refused: the chat closes; keep the text in case it's reopened
        if (!(await session.sendMessage(text))) setInput(text);
    };

    // Character name: user-chosen or AI-generated name is primary; the identity's title is the subtitle
    const characterName = profile?.name || null;
    const characterArchetype = profile?.identity?.title || null;
    const displayName = characterName || characterArchetype || "Your Ideal Self";
    const { situation, avatarUrl } = useCharacterNow(profile, session.sessionStartedAt);
    const [isCharacterNowOpen, setIsCharacterNowOpen] = useState(false);

    const openCharacterNow = () => {
        // Put the keyboard away so the sheet has the whole screen
        (document.activeElement as HTMLElement | null)?.blur();
        setIsCharacterNowOpen(true);
    };

    const handleSelectRouting = (option: SessionRouting) => {
        setSessionRouting(option);
        hasManuallySetRouting.current = true;
        setIsRoutingOpen(false);
        updateCharacterProfile(uid, { default_post_routing: option }).catch(() => {});
    };

    const handleClose = async () => {
        // Stop TTS audio IMMEDIATELY — before any async work
        tts.cleanupAudio();

        if (session.sessionId) {
            if (sessionRouting === 'burn') {
                await session.burnSession();
            } else {
                session.persistClose();
            }
        }

        // Wipe local state
        session.resetSession();
        setInput("");
        setIsRoutingOpen(false);
        setSessionRouting(defaultPostRouting || 'private');
        hasManuallySetRouting.current = false;

        unsuppressAutoPlay();

        onClose();
    };

    const { shouldHoldLastMessage, lastMsg } = tts;

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="fixed left-0 right-0 z-50 bg-zinc-950"
                    style={{
                        top: viewportTop,
                        bottom: keyboardOffset,
                    }}
                >
                    {/* ═══ ZONE 1: HEADER — always pinned to top ═══ */}
                    <MirrorHeader
                        headerRef={headerRef}
                        displayName={displayName}
                        characterName={characterName}
                        characterArchetype={characterArchetype}
                        status={situation?.label}
                        avatarUrl={avatarUrl}
                        showExchangeCount={messages.length > 0}
                        exchangeCount={session.exchangeCount}
                        hasVoice={!!voiceId}
                        autoSpeak={tts.autoSpeak}
                        isSpeaking={tts.isSpeaking}
                        onToggleAutoSpeak={tts.toggleAutoSpeak}
                        onClose={handleClose}
                        onAvatarClick={openCharacterNow}
                    />
                    <CharacterNowSheet
                        isOpen={isCharacterNowOpen}
                        onClose={() => setIsCharacterNowOpen(false)}
                        displayName={displayName}
                        current={situation}
                        situations={profile?.bible?.style?.situations || []}
                        situationAvatars={profile?.avatar?.situations || {}}
                        fallbackAvatarUrl={profile?.avatar?.url}
                    />

                    {/* ═══ ZONE 2: MESSAGES — fills space between header and input ═══ */}
                    <div
                        className="absolute left-0 right-0 overflow-y-auto bg-zinc-950 custom-scrollbar"
                        style={{
                            top: headerHeight,
                            bottom: inputZoneHeight,
                        }}
                    >
                        <MirrorMessageList
                            messages={messages}
                            hiddenMessageId={shouldHoldLastMessage ? lastMsg.id : null}
                            showTypingIndicator={isLoading || shouldHoldLastMessage}
                            hasVoice={!!voiceId}
                            isLoadingTTS={tts.isLoadingTTS}
                            isSpeaking={tts.isSpeaking}
                            onPlayPause={tts.handlePlayPause}
                        />
                    </div>

                    {/* ═══ ZONE 3: INPUT — pinned above keyboard ═══ */}
                    <div
                        ref={inputZoneRef}
                        className="absolute left-0 right-0 bottom-0 bg-zinc-950 border-t border-zinc-800/50"
                    >
                        <div className="max-w-3xl mx-auto px-5 sm:px-8 py-4 relative">
                            {/* Regenerate Button, with the reason the last reply didn't arrive */}
                            {!isLoading && !isSessionLimited && messages.length > 0 && messages[messages.length - 1].role === "user" && (
                                <div className={`absolute left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 w-max max-w-[90vw] ${session.replyError ? '-top-20' : '-top-12'}`}>
                                    {session.replyError && (
                                        <p role="alert" className="text-xs text-amber-400/90 text-center">
                                            {session.replyError === 'too_long' ? t('mirrorChat.replyTooLong')
                                                : session.replyError === 'message_too_long' ? t('mirrorChat.messageTooLongSent', { max: MAX_MESSAGE_CHARS })
                                                : t('mirrorChat.replyFailed')}
                                        </p>
                                    )}
                                    {session.replyError !== 'too_long' && session.replyError !== 'message_too_long' && <button
                                        onClick={session.reload}
                                        className="text-xs bg-zinc-800 text-zinc-400 px-3 py-1.5 rounded-full flex items-center gap-2 hover:text-white hover:bg-zinc-700 transition-colors shadow-lg border border-zinc-700/50"
                                    >
                                        <RefreshCcw className="w-3 h-3" />
                                        {t('mirrorChat.regenerate')}
                                    </button>}
                                </div>
                            )}

                            {/* ═══ ROUTING LABEL + SETTINGS ═══ */}
                            <RoutingMenu
                                routing={sessionRouting}
                                isOpen={isRoutingOpen}
                                setIsOpen={setIsRoutingOpen}
                                onSelect={handleSelectRouting}
                            />

                            {/* Photo preview */}
                            {session.postPhotoUrl && (
                                <div className="flex items-center gap-2 mb-2">
                                    <div className="relative w-10 h-10 rounded-lg overflow-hidden border border-white/10 shrink-0">
                                        <img src={session.postPhotoUrl} alt="" className="w-full h-full object-cover" />
                                    </div>
                                    <span className="text-[10px] text-zinc-600 flex-1">Post photo attached</span>
                                    <button
                                        onClick={session.removePhoto}
                                        className="w-5 h-5 flex items-center justify-center text-zinc-600 hover:text-red-400 transition-colors"
                                        aria-label={t('mirrorChat.removePhoto')}
                                    >
                                        <X className="w-3 h-3" />
                                    </button>
                                </div>
                            )}

                            {/* Session limit reached */}
                            {isSessionLimited && (
                                <div className="bg-zinc-900/60 border border-amber-900/30 rounded-xl p-4 mb-3 flex items-start gap-3">
                                    <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                                    <div>
                                        <p className="text-sm font-semibold text-white mb-1">
                                            {session.isAtExchangeLimit ? t('mirrorChat.sessionComplete') : t('mirrorChat.sessionExpired')}
                                        </p>
                                        <p className="text-xs text-zinc-400">
                                            {session.isAtExchangeLimit
                                                ? t('mirrorChat.sessionCompleteDesc', { max: MAX_EXCHANGES })
                                                : t('mirrorChat.sessionExpiredDesc', { hours: MAX_SESSION_HOURS })
                                            }
                                        </p>
                                    </div>
                                </div>
                            )}

                            {isMessageTooLong && (
                                <p role="alert" className="text-xs text-amber-400/90 mb-2">
                                    {t('mirrorChat.messageTooLong', { max: MAX_MESSAGE_CHARS, count: messageChars })}
                                </p>
                            )}

                            {/* Textarea + inline send button */}
                            <MirrorInputBar
                                textareaRef={textareaRef}
                                input={input}
                                onInputChange={handleInputChange}
                                onSubmit={handleSubmit}
                                onStop={session.stop}
                                isLoading={isLoading}
                                isSessionLimited={isSessionLimited}
                                isTooLong={isMessageTooLong}
                            />
                        </div>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
