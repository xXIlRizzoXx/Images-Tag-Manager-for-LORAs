import React, { useEffect, useRef, useState } from 'react';
import { X, ChevronDown, ChevronRight, User, MapPin, Palette, Camera, Tag as TagIcon, Tags, ChevronsDown, ChevronsUp, Eye, Hand, Footprints, Crown, Brush, Aperture, Sparkles, Shirt, Image as ImageIcon, Scissors, GripVertical } from 'lucide-react';
import { suggestedTagsData, TagCategoryList } from '../constants/tagSuggestions';
import { getCategoryColor, getActiveCategoryColor, TagCategory } from '../utils/tagCategorization';
import { fermaClicDiSeguito } from '../utils/backdropClose';
import type { Strings } from '../constants';

interface TagSuggestionsPanelProps {
    isOpen: boolean;
    onClose: () => void;
    onTagClick: (tag: string) => void;
    lang: string;
    isDarkMode: boolean;
    t: Strings;
    isLightbox?: boolean;
    selectedTags?: string[];
}

const iconMap: Record<string, React.ReactNode> = {
    'User': <User size={16} />,
    'MapPin': <MapPin size={16} />,
    'Palette': <Palette size={16} />,
    'Camera': <Camera size={16} />,
    'Eye': <Eye size={16} />,
    'Hand': <Hand size={16} />,
    'Footprints': <Footprints size={16} />,
    'Crown': <Crown size={16} />,
    'Brush': <Brush size={16} />,
    'Aperture': <Aperture size={16} />,
    'Sparkles': <Sparkles size={16} />,
    'Shirt': <Shirt size={16} />,
    'Image': <ImageIcon size={16} />,
    'Scissors': <Scissors size={16} />,
};

// ITALIANO: Larghezza minima / massima della finestra del panel
// ENGLISH: Minimum / maximum panel width
const MIN_WIDTH = 240;
const MAX_WIDTH = 900;
const DEFAULT_WIDTH = 320;
// ITALIANO: quanto il pannello lascia libero nel visualizzatore: gli stessi 44rem (della pagina, da 1024 px in su) e
//           20.5rem (del contenitore, sotto) delle classi max-w qui in basso, in px.
// ENGLISH: how much the panel leaves free in the viewer: the same 44rem (of the page, from 1024 px up) and 20.5rem (of
//          the container, below) as the max-w classes further down, in px.
const LIGHTBOX_FREE = 704;
const LIGHTBOX_FREE_NARROW = 328;
const STORAGE_KEY = 'tagSuggestionsPanelWidth';

const readStoredWidth = (): number => {
    if (typeof window === 'undefined') return DEFAULT_WIDTH;
    try {
        const stored = parseInt(localStorage.getItem(STORAGE_KEY) || '', 10);
        if (Number.isFinite(stored)) {
            return Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, stored));
        }
    } catch (_) { /* ignore */ }
    return DEFAULT_WIDTH;
};

export const TagSuggestionsPanel: React.FC<TagSuggestionsPanelProps> = ({ isOpen, onClose, onTagClick, lang, isDarkMode, t, isLightbox = false, selectedTags = [] }) => {
    const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>(
        suggestedTagsData.reduce((acc, cat) => ({ ...acc, [cat.id]: false }), {})
    );
    const [panelWidth, setPanelWidth] = useState<number>(() => readStoredWidth());
    const [isResizing, setIsResizing] = useState<boolean>(false);
    const panelRef = useRef<HTMLDivElement>(null);

    const toggleCategory = (id: string) => {
        setExpandedCategories(prev => ({ ...prev, [id]: !prev[id] }));
    };

    const expandAll = () => {
        setExpandedCategories(suggestedTagsData.reduce((acc, cat) => ({ ...acc, [cat.id]: true }), {}));
    };

    const collapseAll = () => {
        setExpandedCategories(suggestedTagsData.reduce((acc, cat) => ({ ...acc, [cat.id]: false }), {}));
    };

    // ITALIANO: Gestione drag del bordo sinistro per ridimensionare
    // ENGLISH: Handle dragging the left edge to resize
    useEffect(() => {
        if (!isResizing) return undefined;

        const handleMove = (e: MouseEvent) => {
            if (!panelRef.current) return;
            const rect = panelRef.current.getBoundingClientRect();
            const newWidth = rect.right - e.clientX;
            // ITALIANO: nel visualizzatore ci si ferma al tetto che si vede: prima il pannello restava fermo, ma la
            //           larghezza saliva fino a 900 e si ritrovava la volta dopo, anche in galleria.
            // ENGLISH: in the viewer it stops at the cap one sees: the panel used to stay still while the width went up
            //          to 900 and came back the next time, in the gallery too.
            const contenitore = panelRef.current.offsetParent;
            const tetto = !isLightbox ? MAX_WIDTH
                : window.innerWidth >= 1024 ? window.innerWidth - LIGHTBOX_FREE
                    : (contenitore ? contenitore.clientWidth : window.innerWidth) - LIGHTBOX_FREE_NARROW;
            const clamped = Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, tetto, newWidth));
            setPanelWidth(clamped);
        };

        const handleUp = () => {
            setIsResizing(false);
            try { localStorage.setItem(STORAGE_KEY, String(panelWidth)); } catch (_) { /* ignore */ }
        };

        document.body.style.cursor = 'ew-resize';
        document.body.style.userSelect = 'none';
        document.addEventListener('mousemove', handleMove);
        document.addEventListener('mouseup', handleUp);

        return () => {
            document.body.style.cursor = '';
            document.body.style.userSelect = '';
            document.removeEventListener('mousemove', handleMove);
            document.removeEventListener('mouseup', handleUp);
        };
    }, [isResizing, panelWidth, isLightbox]);

    const startResize = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsResizing(true);
    };

    const containerStyle: React.CSSProperties = {
        width: isOpen ? `${panelWidth}px` : '0px',
        transition: isResizing ? 'none' : 'width 0.3s ease-in-out',
    };

    // ITALIANO: nel visualizzatore, sotto i 1024 px, il pannello sta SOPRA la foto, appoggiato alla
    //           colonna dei tag (w-64 + gap-4 = 17rem dal bordo destro), e non arriva al bordo
    //           sinistro (la X della foto resta libera). Era una terza colonna da 320 px (fino a 900 se
    //           allargato in galleria): con la finestra a meta' schermo alla foto restavano pochi pixel
    //           o niente, e i suoi pulsanti finivano sopra la colonna dei tag. Da 1024 px in su resta
    //           una colonna, come in galleria, ma con un tetto: 44rem per i margini (3), la colonna dei tag
    //           (20), i due spazi (3) e la foto (18, quanta ne lascia il pannello di partenza con la finestra
    //           piu' piccola). Allargato a schermo intero, dove resta com'e', in una finestra piccola toglieva
    //           tutto il posto alla foto e usciva dallo schermo con la sua X. La larghezza scelta cambia solo
    //           trascinando il bordo (vedi handleMove).
    // ENGLISH: in the viewer, below 1024 px, the panel sits OVER the photo, against the tag column
    //          (w-64 + gap-4 = 17rem from the right edge), and stops short of the left edge (the
    //          photo's X stays free). It was a third 320 px column (up to 900 if widened in the
    //          gallery): with the window at half the screen the photo got a few pixels or none, and
    //          its buttons ended up over the tag column. From 1024 px up it stays a column, as in the
    //          gallery, but with a cap: 44rem for the margins (3), the tag column (20), the two gaps (3)
    //          and the photo (18, what the default panel leaves it in the smallest window). Widened on a
    //          full screen, where it stays as it is, in a small window it took all the photo's room and
    //          left the screen with its X. The chosen width changes only by dragging the
    //          edge (see handleMove).
    return (
        <div
            ref={panelRef}
            style={containerStyle}
            className={`flex flex-col h-full shrink-0 relative overflow-hidden ${isLightbox ? 'max-lg:absolute max-lg:inset-y-0 max-lg:right-[17rem] max-lg:z-[120] max-lg:max-w-[calc(100%_-_20.5rem)] lg:max-w-[calc(100vw_-_44rem)]' : ''} ${isOpen ? (isLightbox ? 'rounded-2xl border shadow-xl' : 'border-l') : (isLightbox ? 'border-0' : 'border-l-0')} ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}`}
        >
            {isOpen && (
                <div
                    onMouseDown={startResize}
                    title={t.resizePanel || 'Drag to resize'}
                    role="separator"
                    aria-orientation="vertical"
                    className={`absolute left-0 top-0 bottom-0 w-1.5 cursor-ew-resize z-50 group/resize transition-colors ${isResizing ? (isDarkMode ? 'bg-indigo-500/70' : 'bg-indigo-500/70') : 'hover:bg-indigo-500/40'}`}
                >
                    <div className={`absolute top-1/2 -translate-y-1/2 left-1/2 -translate-x-1/2 opacity-0 group-hover/resize:opacity-100 transition-opacity ${isResizing ? 'opacity-100' : ''} ${isDarkMode ? 'text-indigo-300' : 'text-indigo-500'}`}>
                        <GripVertical size={14} />
                    </div>
                </div>
            )}
            <div style={{ width: `${panelWidth}px` }} className={`flex flex-col h-full ${isLightbox ? 'max-lg:max-w-full lg:max-w-[calc(100vw_-_44rem)]' : ''}`}>
                <div className={`p-4 border-b flex justify-between items-center shrink-0 ${isDarkMode ? 'border-gray-700 bg-gray-900' : 'border-gray-200 bg-gray-50'}`}>
                    <h2 className={`text-lg font-bold flex items-center gap-2 ${isDarkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                        <Tags size={20} className="text-cyan-500" />
                        {t.suggestedTags || 'Tag Suggeriti'}
                    </h2>
                    <button onClick={() => { fermaClicDiSeguito(); onClose(); }} className={`p-1.5 rounded-full hover:bg-red-500 hover:text-white transition-colors ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                        <X size={18} />
                    </button>
                </div>

                <div className={`flex-1 overflow-y-auto p-[10px] flex flex-col gap-4 lightbox-scroll min-h-0 ${isDarkMode ? 'bg-gray-800' : 'bg-white'}`} style={{ scrollbarGutter: 'stable' }}>
                    <div className="flex gap-2 shrink-0">
                        <button
                            onClick={expandAll}
                            className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white shadow-md active:scale-95`}
                        >
                            <ChevronsDown size={14} />
                            {t.expandAll || 'Expand all'}
                        </button>
                        <button
                            onClick={collapseAll}
                            className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white shadow-md active:scale-95`}
                        >
                            <ChevronsUp size={14} />
                            {t.collapseAll || 'Collapse all'}
                        </button>
                    </div>
                {suggestedTagsData.map((category: TagCategoryList) => {
                    const isExpanded = expandedCategories[category.id];
                    const categoryName = category.name[lang] || category.name['en'];

                    return (
                        <div key={category.id} className={`rounded-xl border overflow-hidden shrink-0 ${isDarkMode ? 'border-gray-700 bg-gray-900/30' : 'border-gray-200 bg-gray-50/50'}`}>
                            <button
                                onClick={() => toggleCategory(category.id)}
                                className={`w-full p-3 flex items-center justify-between transition-colors ${isDarkMode ? 'hover:bg-gray-700/50' : 'hover:bg-gray-100'}`}
                            >
                                <div className={`flex items-center gap-2 font-semibold ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                                    {iconMap[category.icon] || <TagIcon size={16} />}
                                    {categoryName}
                                </div>
                                {isExpanded ? <ChevronDown size={16} className={isDarkMode ? 'text-gray-500' : 'text-gray-400'} /> : <ChevronRight size={16} className={isDarkMode ? 'text-gray-500' : 'text-gray-400'} />}
                            </button>

                            {isExpanded && (
                                <div className={`p-3 pt-2 pb-3 flex flex-wrap gap-3.5`}>
                                    {category.tags.map((tagObj, idx) => {
                                        const translation = tagObj.translations[lang] || tagObj.translations['en'];
                                        const baseColorClass = getCategoryColor(category.id as TagCategory, isDarkMode);
                                        const activeColorClass = getActiveCategoryColor(category.id as TagCategory);
                                        const isSelected = selectedTags.includes(tagObj.tag);

                                        let buttonClass = '';
                                        if (isSelected) {
                                            buttonClass = `${activeColorClass} scale-105 font-bold`;
                                        } else {
                                            buttonClass = `${baseColorClass} border hover:brightness-110 shadow-sm`;
                                        }

                                        return (
                                            <div key={idx} className="relative group">
                                                <button
                                                    onClick={() => onTagClick(tagObj.tag)}
                                                    className={`px-2 py-1 rounded-full text-[11px] transition-all flex items-center gap-1 hover:scale-105 active:scale-95 ${buttonClass}`}
                                                >
                                                    {translation}
                                                </button>

                                                {/* Tooltip */}
                                                <div className={`absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 rounded text-[10px] font-bold whitespace-nowrap opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50 shadow-lg pointer-events-none ${isDarkMode ? 'bg-gray-700 text-white border border-gray-600' : 'bg-gray-800 text-white'}`}>
                                                    {tagObj.tag}
                                                    <div className={`absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent ${isDarkMode ? 'border-t-gray-700' : 'border-t-gray-800'}`}></div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
            </div>
        </div>
    );
};
