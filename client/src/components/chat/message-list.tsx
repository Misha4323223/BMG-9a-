import { useEffect, useRef, useState } from "react";
import { MessageWithUser, User } from "@shared/schema";
import { Bot, FileText, Image, Video, Music, Download, Triangle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import MessageToTask from "../tasks/message-to-task";
import { useTasks } from "@/hooks/use-tasks";
import { ClickableVariants } from "./clickable-variants";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";

interface MessageListProps {
  messages: MessageWithUser[];
  currentUser: User | null;
  users: User[];
  chatType: "general" | "private" | "design" | "wholesale";
  isLoading: boolean;
  userId?: string;
}

export default function MessageList({ messages, currentUser, users, chatType, isLoading, userId }: MessageListProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { createTask, isCreating } = useTasks();
  const [vectorizingImages, setVectorizingImages] = useState<Record<string, boolean>>({});
  const [vectorizedFiles, setVectorizedFiles] = useState<Record<string, {url: string, filename: string}>>({});
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Dynamic colors based on chat type
  const getChatColors = (chatType: "general" | "private" | "design" | "wholesale") => {
    switch (chatType) {
      case "general":
        return {
          primary: "green-500",
          light: "green-300", 
          dark: "green-900",
          text: "green-400",
          hover: "green-300",
          bg: "green-900/20"
        };
      case "private":
        return {
          primary: "red-500",
          light: "red-300",
          dark: "red-900", 
          text: "red-400",
          hover: "red-300",
          bg: "red-900/20"
        };
      case "design":
        return {
          primary: "purple-500",
          light: "purple-300",
          dark: "purple-900",
          text: "purple-400",
          hover: "purple-300",
          bg: "purple-900/20"
        };
      case "wholesale":
        return {
          primary: "orange-500",
          light: "orange-300",
          dark: "orange-900",
          text: "orange-400",
          hover: "orange-300",
          bg: "orange-900/20"
        };
      default:
        return {
          primary: "cyan-500",
          light: "cyan-300",
          dark: "cyan-900",
          text: "cyan-400",
          hover: "cyan-300",
          bg: "cyan-900/20"
        };
    }
  };

  const colors = getChatColors(chatType);
  
  // Статические классы для Tailwind CSS
  const getStaticColors = (chatType: string) => {
    switch (chatType) {
      case 'general':
        return {
          primary: 'green-500',
          text: 'green-400', 
          light: 'green-300',
          hover: 'green-200',
          bg: 'green-900/20',
          userText: 'text-white', // для обычных сообщений
          aiText: 'text-green-300' // для AI сообщений
        };
      case 'private':
        return {
          primary: 'red-500',
          text: 'red-400',
          light: 'red-300', 
          hover: 'red-200',
          bg: 'red-900/20',
          userText: 'text-white',
          aiText: 'text-red-300'
        };
      case 'design':
        return {
          primary: 'purple-500',
          text: 'purple-400',
          light: 'purple-300',
          hover: 'purple-200', 
          bg: 'purple-900/20',
          userText: 'text-white',
          aiText: 'text-purple-300'
        };
      case 'wholesale':
        return {
          primary: 'orange-500',
          text: 'orange-400',
          light: 'orange-300',
          hover: 'orange-200',
          bg: 'orange-900/20', 
          userText: 'text-white',
          aiText: 'text-orange-300'
        };
      default:
        return {
          primary: 'green-500',
          text: 'green-400',
          light: 'green-300',
          hover: 'green-200',
          bg: 'green-900/20',
          userText: 'text-white',
          aiText: 'text-green-300'
        };
    }
  };
  
  const staticColors = getStaticColors(chatType);

  // Функция для получения статических классов пользовательских сообщений
  const getUserMessageClasses = (chatType: string) => {
    switch (chatType) {
      case 'general':
        return 'bg-gradient-to-r from-green-500 to-green-400 text-black';
      case 'private':
        return 'bg-gradient-to-r from-red-500 to-red-400 text-black';
      case 'design':
        return 'bg-gradient-to-r from-purple-500 to-purple-400 text-black';
      case 'wholesale':
        return 'bg-gradient-to-r from-orange-500 to-orange-400 text-black';
      default:
        return 'bg-gradient-to-r from-green-500 to-green-400 text-black';
    }
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const formatTime = (date: Date | string | null) => {
    if (!date) return "";
    const d = new Date(date);
    return d.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  };

  const getFileIcon = (mimetype: string) => {
    if (mimetype.startsWith('image/')) return <Image className="h-4 w-4" />;
    if (mimetype.startsWith('video/')) return <Video className="h-4 w-4" />;
    if (mimetype.startsWith('audio/')) return <Music className="h-4 w-4" />;
    return <FileText className="h-4 w-4" />;
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const downloadImage = async (imageUrl: string, filename: string) => {
    try {
      const response = await fetch(imageUrl);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Ошибка при скачивании изображения:', error);
    }
  };

  // Скачивание SVG файлов через fetch и blob для корректной обработки
  const downloadSVGDirect = async (svgUrl: string, filename: string) => {
    try {
      console.log('📁 Скачивание SVG файла:', svgUrl);
      const response = await fetch(svgUrl);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      console.log('✅ SVG файл успешно скачан');
    } catch (error) {
      console.error('❌ Ошибка при скачивании SVG:', error);
    }
  };

  const vectorizeImage = async (imageUrl: string, filename: string) => {
    try {
      const imageKey = `${imageUrl}-${filename}`;
      setVectorizingImages(prev => ({ ...prev, [imageKey]: true }));

      console.log('🎨 Vectorizing image:', imageUrl);

      const res = await apiRequest('POST', '/api/vectorize', {
        imageUrl: imageUrl
      });
      const response = await res.json() as {
        success: boolean;
        vectorizedUrl: string;
        originalSize: number;
        vectorizedSize: number;
        compressionRatio: string;
      };

      if (response.success) {
        const svgFilename = filename.replace(/\.[^/.]+$/, '_vectorized.svg');
        
        console.log('🎯 Vectorization successful, saving state...');
        
        // Сохраняем информацию о векторизованном файле для кнопки скачивания
        setVectorizedFiles(prev => ({ 
          ...prev, 
          [imageKey]: { url: response.vectorizedUrl, filename: svgFilename } 
        }));
        
        console.log('💾 Vectorized files state updated:', { [imageKey]: { url: response.vectorizedUrl, filename: svgFilename } });
        
        // Убираем автоматическое создание сообщения в чате
        // await createVectorizedMessage(response.vectorizedUrl, svgFilename);
        
        const sizeKB = (response.vectorizedSize / 1024).toFixed(1);
        
        toast({
          title: "✅ Векторизация завершена!",
          description: `SVG файл готов к скачиванию (${sizeKB} KB). Экономия: ${response.compressionRatio}%`,
          duration: 5000,
        });
        
        console.log('✅ Vectorization successful!');
        console.log(`📊 Size: ${response.originalSize} → ${response.vectorizedSize} bytes`);
      }
    } catch (error) {
      console.error('❌ Vectorization error:', error);
      toast({
        title: "❌ Ошибка векторизации",
        description: "Попробуйте еще раз или обратитесь в поддержку",
        variant: "destructive",
        duration: 5000,
      });
    } finally {
      const imageKey = `${imageUrl}-${filename}`;
      setVectorizingImages(prev => ({ ...prev, [imageKey]: false }));
    }
  };

  const createVectorizedMessage = async (vectorizedUrl: string, svgFilename: string) => {
    try {
      await apiRequest('POST', '/api/messages', {
        content: `🎨 Векторизованный файл готов: ${svgFilename}`,
        attachments: [vectorizedUrl],
        attachmentTypes: ['image/svg+xml'],
        attachmentNames: [svgFilename],
        isAI: true,
        chatType: chatType,
        privateChatUserId: userId
      });
      
      // Инвалидируем кэш сообщений для обновления списка
      await queryClient.invalidateQueries({
        queryKey: ["/api/messages", chatType, userId]
      });
      
      console.log('✅ Created vectorized message in chat and invalidated cache');
    } catch (error) {
      console.error('❌ Error creating vectorized message:', error);
    }
  };



  const renderAttachments = (message: MessageWithUser) => {
    if (!message.attachments || message.attachments.length === 0) return null;

    return (
      <div className="mt-3 space-y-2">
        {message.attachments.map((attachment, index) => {
          const mimetype = message.attachmentTypes?.[index] || '';
          const filename = message.attachmentNames?.[index] || 'Файл';
          
          if (mimetype.startsWith('image/')) {
            return (
              <div key={index} className="max-w-xs relative group">
                <img 
                  src={attachment} 
                  alt={filename}
                  className={`rounded-lg border border-${colors.primary}/30 max-w-full h-auto cursor-pointer hover:opacity-90 transition-opacity`}
                  onClick={() => window.open(attachment, '_blank')}
                />
                {/* Button overlay */}
                <div className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                  {/* Vectorize button */}
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      vectorizeImage(attachment, filename);
                    }}
                    disabled={vectorizingImages[`${attachment}-${filename}`]}
                    className="h-8 w-8 p-0 bg-purple-900/70 hover:bg-purple-800/90 border border-purple-500/50 text-purple-300 hover:text-purple-100 disabled:opacity-50"
                    title="Векторизовать в SVG"
                    data-testid={`button-vectorize-image-${index}`}
                  >
                    {vectorizingImages[`${attachment}-${filename}`] ? (
                      <div className="animate-spin h-4 w-4 border-2 border-purple-300 border-t-transparent rounded-full" />
                    ) : (
                      <Triangle className="h-4 w-4" />
                    )}
                  </Button>
                  
                  {/* Download button */}
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      downloadImage(attachment, filename);
                    }}
                    className={`h-8 w-8 p-0 bg-black/70 hover:bg-black/90 border border-${colors.primary}/50 text-${colors.light} hover:text-${colors.light}`}
                    title="Скачать изображение"
                    data-testid={`button-download-image-${index}`}
                  >
                    <Download className="h-4 w-4" />
                  </Button>
                </div>
                
                {/* Download SVG button - показывается только после векторизации */}
                {vectorizedFiles[`${attachment}-${filename}`] && (
                  <div className="mt-1 flex justify-start">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        const vectorized = vectorizedFiles[`${attachment}-${filename}`];
                        downloadSVGDirect(vectorized.url, vectorized.filename);
                      }}
                      className="w-auto px-2 py-1 bg-green-900/30 hover:bg-green-800/50 border-green-500/50 text-green-300 hover:text-green-100 text-xs h-6"
                      data-testid={`button-download-svg-${index}`}
                    >
                      <Download className="h-2 w-2 mr-1" />
                      Скачать SVG
                    </Button>
                  </div>
                )}
                
                <div className="flex items-center justify-between mt-1">
                  <p className={`text-xs text-${colors.text}`}>{filename}</p>
                </div>
              </div>
            );
          }

          if (mimetype.startsWith('video/')) {
            return (
              <div key={index} className="max-w-xs">
                <video 
                  controls 
                  className="rounded-lg border border-cyan-500/30 max-w-full h-auto"
                >
                  <source src={attachment} type={mimetype} />
                  Ваш браузер не поддерживает видео.
                </video>
                <p className={`text-xs text-${colors.text} mt-1`}>{filename}</p>
              </div>
            );
          }

          if (mimetype.startsWith('audio/')) {
            return (
              <div key={index} className="max-w-xs">
                <audio 
                  controls 
                  className="w-full"
                >
                  <source src={attachment} type={mimetype} />
                  Ваш браузер не поддерживает аудио.
                </audio>
                <p className={`text-xs text-${colors.text} mt-1`}>{filename}</p>
              </div>
            );
          }

          // Other file types
          return (
            <div key={index} className={`flex items-center gap-2 bg-${colors.bg} border border-${colors.primary}/30 rounded-lg px-3 py-2 max-w-xs`}>
              {getFileIcon(mimetype)}
              <div className="flex-1 min-w-0">
                <p className={`text-sm text-${colors.light} truncate`}>{filename}</p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => window.open(attachment, '_blank')}
                className={`h-6 w-6 p-0 text-${colors.text} hover:text-${colors.hover}`}
                title="Скачать файл"
              >
                <Download className="h-3 w-3" />
              </Button>
            </div>
          );
        })}
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="flex items-start space-x-3">
            <Skeleton className="w-8 h-8 rounded-full" />
            <div className="flex-1">
              <Skeleton className="h-4 w-24 mb-2" />
              <Skeleton className="h-16 w-72 rounded-2xl" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  // Filter out duplicate messages to prevent React key warnings
  const uniqueMessages = messages.filter((message, index, array) => {
    // Keep only the first occurrence of each message ID
    return array.findIndex(m => m.id === message.id) === index;
  });

  return (
    <div className="flex-1 overflow-y-auto p-3 lg:p-4 space-y-3 lg:space-y-4 mobile-scroll" data-testid="message-list">
      {uniqueMessages.map((message, index) => {
        const isCurrentUserMessage = message.userId === currentUser?.id;
        const isAI = message.isAI;

        return (
          <div 
            key={`${message.id}-${index}`} 
            className="flex items-start space-x-2 lg:space-x-3 group"
            data-testid={`message-${message.id}`}
          >
            {/* Avatar */}
            {isAI ? (
              <div className={"w-8 h-8 lg:w-8 lg:h-8 bg-gradient-to-br from-" + colors.text + " to-" + colors.primary + " rounded-full flex items-center justify-center flex-shrink-0 neon-glow"}>
                <Bot className="text-black text-xs" />
              </div>
            ) : (
              <img
                src={
                  message.user?.avatar ||
                  `https://ui-avatars.com/api/?name=${encodeURIComponent(
                    message.user?.displayName || "User"
                  )}&size=32`
                }
                alt={message.user?.displayName || "User"}
                className="w-8 h-8 lg:w-8 lg:h-8 rounded-full flex-shrink-0"
                data-testid={`img-message-avatar-${message.id}`}
              />
            )}

            <div className="flex-1 min-w-0">
              {/* Header */}
              <div className="flex items-center justify-between mb-1 flex-wrap">
                <div className="flex items-center space-x-1 lg:space-x-2 flex-wrap">
                  {isAI ? (
                    <>
                      <span className={"text-sm font-medium text-" + colors.light} data-testid={`text-ai-name-${message.id}`}>
                        Booomerangs AI
                      </span>
                      <span className={"px-2 py-0.5 bg-" + colors.primary + "/80 text-black text-xs font-medium rounded-full hidden sm:inline"}>
                        {message.chatType === "private" ? "Личный ИИ" : "Командный ИИ"}
                      </span>
                    </>
                  ) : (
                    <>
                      <span 
                        className={"text-sm font-medium text-" + colors.light + " truncate"}
                        data-testid={`text-message-author-${message.id}`}
                      >
                        {message.user?.displayName || "Анонимный узел"}
                      </span>
                      {isCurrentUserMessage && (
                        <span className={"px-2 py-0.5 bg-" + colors.primary + "/80 text-black text-xs font-medium rounded-full"}>
                          Вы
                        </span>
                      )}
                    </>
                  )}
                  <span 
                    className={"text-xs text-" + colors.primary + " flex-shrink-0"}
                    data-testid={`text-message-time-${message.id}`}
                  >
                    {formatTime(message.timestamp)}
                  </span>
                </div>
                
                {/* Action Buttons */}
                {chatType === "general" && message.content && !isAI && (
                  <div className="flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <MessageToTask
                      message={message}
                      users={users}
                      currentUser={currentUser}
                      chatType={chatType}
                      onCreateTask={createTask}
                      isCreating={isCreating}
                    />
                  </div>
                )}
              </div>

              {/* Message Content */}
              <div className="space-y-2">
                {message.content && (
                  <div
                    className={`message-bubble rounded-2xl rounded-tl-sm px-3 lg:px-4 py-2 lg:py-3 max-w-xs sm:max-w-sm lg:max-w-lg ${
                      isAI
                        ? "holographic neon-glow"
                        : isCurrentUserMessage
                        ? getUserMessageClasses(chatType)
                        : "bg-gray-900/90 border border-gray-600/50"
                    }`}
                    data-testid={`text-message-content-${message.id}`}
                  >
                    <div className={`markdown-content ${
                      isCurrentUserMessage && !isAI 
                        ? "text-black font-medium" 
                        : isAI 
                        ? staticColors.aiText 
                        : staticColors.userText
                    }`}>
                      {isAI && chatType === "design" ? (
                        <ClickableVariants 
                          content={message.content}
                          messageId={message.id}
                          chatType={chatType}
                          currentUserId={currentUser?.id}
                        />
                      ) : (
                        <ReactMarkdown 
                          remarkPlugins={[remarkGfm]}
                          components={{
                            h1: ({ children }) => <h1 className={`text-sm font-bold mb-2 ${staticColors.aiText}`}>{children}</h1>,
                            h2: ({ children }) => <h2 className={`text-xs font-bold mb-2 ${staticColors.aiText}`}>{children}</h2>,
                            h3: ({ children }) => <h3 className={`text-xs font-bold mb-1 ${staticColors.aiText}`}>{children}</h3>,
                            p: ({ children }) => <p className="mb-2 last:mb-0 text-xs">{children}</p>,
                            strong: ({ children }) => <strong className={`font-bold ${staticColors.aiText}`}>{children}</strong>,
                            ul: ({ children }) => <ul className="list-disc list-inside mb-2 space-y-1">{children}</ul>,
                            ol: ({ children }) => <ol className="list-decimal list-inside mb-2 space-y-1">{children}</ol>,
                            li: ({ children }) => <li className="text-xs">{children}</li>,
                            code: ({ children }) => <code className={`bg-gray-800 px-1 py-0.5 rounded ${staticColors.aiText} text-[10px]`}>{children}</code>,
                            pre: ({ children }) => <pre className={`bg-gray-800 p-2 rounded mb-2 text-[10px] overflow-x-auto`}>{children}</pre>,
                            blockquote: ({ children }) => <blockquote className={`border-l-2 border-${colors.primary} pl-3 italic ${staticColors.aiText}`}>{children}</blockquote>,
                            a: ({ href, children }) => <a href={href} className={`text-${colors.text} hover:text-${colors.hover} underline`} target="_blank" rel="noopener noreferrer">{children}</a>
                          }}
                        >
                          {message.content}
                        </ReactMarkdown>
                      )}
                    </div>
                  </div>
                )}
                
                {/* Attachments */}
                {renderAttachments(message)}
              </div>
            </div>
          </div>
        );
      })}
      <div ref={messagesEndRef} />
    </div>
  );
}
