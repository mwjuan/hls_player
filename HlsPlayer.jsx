import React, { useState, useRef, useEffect, useCallback } from 'react';
import Hls from 'hls.js';

const HlsPlayer = () => {
  // 状态管理
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [errorMessage, setErrorMessage] = useState('加载视频时发生错误');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hlsSupport, setHlsSupport] = useState('检测中...');
  const [currentStatus, setCurrentStatus] = useState('未加载');
  const [bufferProgress, setBufferProgress] = useState('0%');
  const [hlsUrl, setHlsUrl] = useState('https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8');

  // 引用
  const videoRef = useRef(null);
  const containerRef = useRef(null);
  const hlsRef = useRef(null);

  // 检查浏览器HLS支持
  const checkHlsSupport = useCallback(() => {
    if (videoRef.current) {
      const hasNativeHls = videoRef.current.canPlayType('application/vnd.apple.mpegurl') !== '';
      setHlsSupport(hasNativeHls ? '原生支持' : '需要 hls.js 支持');
      return hasNativeHls;
    }
    return false;
  }, []);

  // 加载HLS流
  const loadHlsStream = useCallback((url) => {
    // 清除之前的实例
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    // 重置状态
    setIsLoading(true);
    setHasError(false);
    setCurrentStatus('加载中...');

    // 验证URL
    if (!url || !url.endsWith('.m3u8')) {
      setHasError(true);
      setErrorMessage('请输入有效的 HLS 流地址 (.m3u8)');
      setIsLoading(false);
      setCurrentStatus('错误');
      return;
    }

    const hasNativeHls = checkHlsSupport();

    try {
      if (hasNativeHls) {
        // 原生支持
        if (videoRef.current) {
          videoRef.current.src = url;
          setCurrentStatus('加载中...');
        }
      } else {
        // 使用hls.js
        if (Hls.isSupported()) {
          hlsRef.current = new Hls({
            maxBufferLength: 30,
            maxMaxBufferLength: 60,
            startLevel: -1 // 自动选择适合的级别
          });

          // 绑定事件
          hlsRef.current.on(Hls.Events.MEDIA_ATTACHED, () => {
            hlsRef.current.loadSource(url);
            hlsRef.current.on(Hls.Events.MANIFEST_PARSED, () => {
              setIsLoading(false);
              setCurrentStatus('就绪');
            });
            hlsRef.current.on(Hls.Events.ERROR, handleHlsError);
          });

          if (videoRef.current) {
            hlsRef.current.attachMedia(videoRef.current);
          }
        } else {
          setHasError(true);
          setErrorMessage('您的浏览器不支持 HLS 流媒体播放');
          setIsLoading(false);
          setCurrentStatus('不支持');
        }
      }
    } catch (error) {
      console.error('加载HLS流失败:', error);
      setHasError(true);
      setErrorMessage(`加载失败: ${error.message}`);
      setIsLoading(false);
      setCurrentStatus('错误');
    }
  }, [checkHlsSupport]);

  // 处理HLS错误
  const handleHlsError = useCallback((event, data) => {
    console.error('HLS错误:', data);
    setIsLoading(false);

    let errorMsg = '播放出错';
    if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
      errorMsg = '网络错误，无法加载视频';
      // 尝试恢复网络错误
      if (data.fatal && hlsRef.current) {
        switch(data.details) {
          case Hls.ErrorDetails.NETWORK_ERROR:
            hlsRef.current.startLoad();
            return;
          case Hls.ErrorDetails.MEDIA_ERROR:
            hlsRef.current.recoverMediaError();
            return;
        }
      }
    } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
      errorMsg = '媒体错误，无法播放视频';
    }

    setHasError(true);
    setErrorMessage(errorMsg);
    setCurrentStatus('错误');
  }, []);

  // 处理视频错误
  const handleVideoError = useCallback((e) => {
    console.error('视频错误:', e);
    setIsLoading(false);
    setHasError(true);
    setErrorMessage(`视频播放错误: ${e.target.error?.message || '未知错误'}`);
    setCurrentStatus('错误');
  }, []);

  // 播放/暂停切换
  const togglePlayPause = useCallback(() => {
    if (videoRef.current) {
      if (videoRef.current.paused) {
        videoRef.current.play()
          .then(() => {
            setIsPlaying(true);
            setCurrentStatus('播放中');
          })
          .catch(error => {
            console.error('播放失败:', error);
            setHasError(true);
            setErrorMessage(`播放失败: ${error.message}`);
          });
      } else {
        videoRef.current.pause();
        setIsPlaying(false);
        setCurrentStatus('已暂停');
      }
    }
  }, []);

  // 切换全屏
  const toggleFullscreen = useCallback(() => {
    if (containerRef.current) {
      if (!document.fullscreenElement) {
        containerRef.current.requestFullscreen().catch(err => {
          console.error(`全屏切换错误: ${err.message}`);
        }).then(() => {
          setIsFullscreen(true);
        });
      } else {
        if (document.exitFullscreen) {
          document.exitFullscreen().then(() => {
            setIsFullscreen(false);
          });
        }
      }
    }
  }, []);

  // 更新缓冲进度
  const updateBufferProgress = useCallback(() => {
    if (videoRef.current && videoRef.current.buffered.length > 0) {
      const bufferedEnd = videoRef.current.buffered.end(videoRef.current.buffered.length - 1);
      const duration = videoRef.current.duration;
      if (duration > 0) {
        const bufferedPercent = Math.round((bufferedEnd / duration) * 100);
        setBufferProgress(`${bufferedPercent}%`);
      }
    }
    requestAnimationFrame(updateBufferProgress);
  }, []);

  // 键盘快捷键处理
  const handleKeyDown = useCallback((e) => {
    // 空格键控制播放/暂停
    if (e.code === 'Space' && document.activeElement.tagName !== 'INPUT') {
      e.preventDefault();
      togglePlayPause();
    }
    
    // Ctrl+F控制全屏
    if (e.code === 'KeyF' && e.ctrlKey) {
      e.preventDefault();
      toggleFullscreen();
    }
  }, [togglePlayPause, toggleFullscreen]);

  // 生命周期管理
  useEffect(() => {
    checkHlsSupport();
    updateBufferProgress();
    document.addEventListener('keydown', handleKeyDown);
    
    // 初始加载
    loadHlsStream(hlsUrl);

    // 清理函数
    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
      }
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [checkHlsSupport, updateBufferProgress, handleKeyDown, loadHlsStream, hlsUrl]);

  // 视频事件监听
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleLoadedMetadata = () => {
      setIsLoading(false);
      setCurrentStatus('就绪');
    };

    const handlePlay = () => {
      setIsPlaying(true);
      setCurrentStatus('播放中');
    };

    const handlePause = () => {
      setIsPlaying(false);
      setCurrentStatus('已暂停');
    };

    const handleEnded = () => {
      setCurrentStatus('已结束');
      setIsPlaying(false);
    };

    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePause);
    video.addEventListener('ended', handleEnded);
    video.addEventListener('error', handleVideoError);

    return () => {
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePause);
      video.removeEventListener('ended', handleEnded);
      video.removeEventListener('error', handleVideoError);
    };
  }, [handleVideoError]);

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <header className="mb-8 text-center">
        <h1 className="text-[clamp(1.8rem,4vw,2.5rem)] font-bold text-gray-800 mb-2">
          React HLS 流媒体播放器
        </h1>
        <p className="text-gray-600">使用 hls.js 播放 HLS 流的 React 示例</p>
      </header>
      
      <main>
        {/* 播放器容器 */}
        <div className="bg-white rounded-xl overflow-hidden shadow-lg mb-6">
          <div ref={containerRef} className="relative">
            {/* 视频元素 */}
            <video 
              ref={videoRef}
              className="w-full aspect-video bg-black"
              controls
              poster="https://picsum.photos/1280/720?grayscale&blur=2"
              playsInline
            >
              您的浏览器不支持 HTML5 视频播放
            </video>
            
            {/* 加载指示器 */}
            {isLoading && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                <div className="text-white text-4xl">
                  <i className="fa fa-circle-o-notch fa-spin"></i>
                </div>
              </div>
            )}
            
            {/* 错误提示 */}
            {hasError && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/80">
                <div className="text-white text-center p-6">
                  <i className="fa fa-exclamation-triangle text-4xl mb-4 text-yellow-400"></i>
                  <p className="text-xl">{errorMessage}</p>
                </div>
              </div>
            )}
          </div>
          
          {/* 控制栏补充 */}
          <div className="p-4 bg-gray-50 border-t border-gray-200">
            <div className="flex flex-wrap gap-4 items-center">
              <div className="flex-1 min-w-[200px]">
                <label htmlFor="hlsUrl" className="block text-sm font-medium text-gray-700 mb-1">
                  HLS 流地址:
                </label>
                <div className="flex">
                  <input 
                    type="text" 
                    id="hlsUrl" 
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-l-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    value={hlsUrl}
                    onChange={(e) => setHlsUrl(e.target.value)}
                    placeholder="输入 HLS 流地址 (.m3u8)"
                  />
                  <button 
                    onClick={() => loadHlsStream(hlsUrl.trim())}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-r-md transition-colors duration-200"
                  >
                    加载
                  </button>
                </div>
              </div>
              
              <div className="flex gap-2">
                <button 
                  onClick={togglePlayPause}
                  className="bg-blue-600 hover:bg-blue-700 text-white p-2 rounded transition-all duration-200"
                >
                  <i className={`fa ${isPlaying ? 'fa-pause' : 'fa-play'}`}></i>
                  {isPlaying ? ' 暂停' : ' 播放'}
                </button>
                <button 
                  onClick={toggleFullscreen}
                  className="bg-gray-200 hover:bg-blue-600 text-gray-700 hover:text-white p-2 rounded transition-all duration-200"
                >
                  <i className={`fa ${isFullscreen ? 'fa-compress' : 'fa-expand'}`}></i>
                  {isFullscreen ? ' 退出全屏' : ' 全屏'}
                </button>
              </div>
            </div>
          </div>
        </div>
        
        {/* 信息面板 */}
        <div className="bg-white rounded-xl p-6 shadow-lg">
          <h2 className="text-xl font-semibold mb-4 text-gray-800">播放器信息</h2>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <h3 className="font-medium text-gray-700 mb-2">播放状态</h3>
              <div className="text-gray-600 space-y-1">
                <p><span className="font-medium">HLS 支持:</span> {hlsSupport}</p>
                <p><span className="font-medium">当前状态:</span> {currentStatus}</p>
                <p><span className="font-medium">缓冲进度:</span> {bufferProgress}</p>
              </div>
            </div>
            <div>
              <h3 className="font-medium text-gray-700 mb-2">使用说明</h3>
              <ul className="text-gray-600 space-y-1 list-disc list-inside">
                <li>可以使用默认的测试 HLS 流，也可以输入自定义的 .m3u8 地址</li>
                <li>播放器支持常见的播放控制：暂停/播放、音量调节、进度控制等</li>
                <li>如果浏览器原生支持 HLS，将使用原生播放方式</li>
                <li>否则将自动使用 hls.js 库进行播放</li>
                <li>快捷键：空格(播放/暂停)，Ctrl+F(全屏切换)</li>
              </ul>
            </div>
          </div>
        </div>
      </main>
      
      <footer className="mt-12 text-center text-gray-500 text-sm">
        <p>React HLS 播放器示例 | 使用 hls.js 构建</p>
      </footer>
    </div>
  );
};

export default HlsPlayer;
