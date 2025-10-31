import React, { useState, useRef, useEffect, useCallback } from 'react';
import Hls from 'hls.js';
import { Button, Input, Card, message, Spin, Alert, Progress, Space, Divider } from 'antd';
import { PlayCircleOutlined, PauseCircleOutlined, FullscreenOutlined, FullscreenExitOutlined, ReloadOutlined, SettingOutlined } from '@ant-design/icons';

const { TextArea } = Input;

const HlsPlayer = () => {
  // 状态管理
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [errorMessage, setErrorMessage] = useState('加载视频时发生错误');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hlsSupport, setHlsSupport] = useState('检测中...');
  const [currentStatus, setCurrentStatus] = useState('未加载');
  const [bufferProgress, setBufferProgress] = useState(0);
  const [hlsUrl, setHlsUrl] = useState('https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8');
  const [volume, setVolume] = useState(80); // 默认音量80%
  const [showControls, setShowControls] = useState(true);

  // 引用
  const videoRef = useRef(null);
  const containerRef = useRef(null);
  const hlsRef = useRef(null);
  const controlsTimeoutRef = useRef(null);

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
      message.error('无效的HLS流地址');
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
              message.success('视频加载成功');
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
          message.error('浏览器不支持HLS播放');
        }
      }
    } catch (error) {
      console.error('加载HLS流失败:', error);
      setHasError(true);
      setErrorMessage(`加载失败: ${error.message}`);
      setIsLoading(false);
      setCurrentStatus('错误');
      message.error(`加载失败: ${error.message}`);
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
    message.error(errorMsg);
  }, []);

  // 处理视频错误
  const handleVideoError = useCallback((e) => {
    console.error('视频错误:', e);
    setIsLoading(false);
    setHasError(true);
    setErrorMessage(`视频播放错误: ${e.target.error?.message || '未知错误'}`);
    setCurrentStatus('错误');
    message.error(`视频播放错误: ${e.target.error?.message || '未知错误'}`);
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
            message.error(`播放失败: ${error.message}`);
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
          message.error(`全屏切换错误: ${err.message}`);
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
        setBufferProgress(bufferedPercent);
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

  // 处理音量变化
  const handleVolumeChange = useCallback((value) => {
    setVolume(value);
    if (videoRef.current) {
      videoRef.current.volume = value / 100;
    }
  }, []);

  // 显示控制栏
  const showControlsPanel = useCallback(() => {
    setShowControls(true);
    
    // 清除之前的定时器
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    
    // 设置新的定时器，5秒后隐藏控制栏
    controlsTimeoutRef.current = setTimeout(() => {
      setShowControls(false);
    }, 5000);
  }, []);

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
      if (controlsTimeoutRef.current) {
        clearTimeout(controlsTimeoutRef.current);
      }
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

    const handleMouseMove = () => {
      showControlsPanel();
    };

    const handleMouseLeave = () => {
      // 鼠标离开时不立即隐藏，给用户时间反应
      if (controlsTimeoutRef.current) {
        clearTimeout(controlsTimeoutRef.current);
      }
      controlsTimeoutRef.current = setTimeout(() => {
        setShowControls(false);
      }, 1000);
    };

    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePause);
    video.addEventListener('ended', handleEnded);
    video.addEventListener('error', handleVideoError);
    video.addEventListener('mousemove', handleMouseMove);

    if (containerRef.current) {
      containerRef.current.addEventListener('mouseleave', handleMouseLeave);
    }

    return () => {
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePause);
      video.removeEventListener('ended', handleEnded);
      video.removeEventListener('error', handleVideoError);
      video.removeEventListener('mousemove', handleMouseMove);
      
      if (containerRef.current) {
        containerRef.current.removeEventListener('mouseleave', handleMouseLeave);
      }
    };
  }, [handleVideoError, showControlsPanel]);

  // 初始化音量
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.volume = volume / 100;
    }
  }, [volume]);

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '20px' }}>
      <div style={{ textAlign: 'center', marginBottom: '32px' }}>
        <h1 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '8px' }}>
          React HLS 流媒体播放器
        </h1>
        <p style={{ color: '#666' }}>使用 hls.js 和 Ant Design 构建的 HLS 播放器</p>
      </div>
      
      <Card className="mb-6" style={{ borderRadius: '8px', overflow: 'hidden' }}>
        <div ref={containerRef} style={{ position: 'relative', width: '100%', backgroundColor: '#000' }} onMouseMove={showControlsPanel}>
          {/* 视频元素 */}
          <video 
            ref={videoRef}
            style={{ width: '100%', aspectRatio: '16/9' }}
            controls={false} // 禁用原生控制栏，使用自定义控制栏
            poster="https://picsum.photos/1280/720?grayscale&blur=2"
            playsInline
          >
            您的浏览器不支持 HTML5 视频播放
          </video>
          
          {/* 加载指示器 */}
          {isLoading && (
            <div style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: 'rgba(0, 0, 0, 0.5)'
            }}>
              <Spin size="large" tip="视频加载中..." style={{ color: '#fff' }} />
            </div>
          )}
          
          {/* 错误提示 */}
          {hasError && (
            <div style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: 'rgba(0, 0, 0, 0.8)'
            }}>
              <Alert
                message="播放错误"
                description={errorMessage}
                type="error"
                showIcon
                style={{ maxWidth: '500px' }}
              />
            </div>
          )}
          
          {/* 自定义控制栏 */}
          {showControls && (
            <div style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              background: 'linear-gradient(transparent, rgba(0,0,0,0.8))',
              padding: '16px',
              color: '#fff',
              transition: 'opacity 0.3s ease'
            }}>
              <Progress 
                percent={bufferProgress} 
                strokeColor="#1890ff" 
                trailColor="rgba(255,255,255,0.3)" 
                style={{ marginBottom: '12px' }}
              />
              <Space size="middle" align="center">
                <Button 
                  type="text" 
                  icon={isPlaying ? <PauseCircleOutlined style={{ fontSize: '24px', color: '#fff' }} /> : <PlayCircleOutlined style={{ fontSize: '24px', color: '#fff' }} />}
                  onClick={togglePlayPause}
                  style={{ minWidth: '40px' }}
                />
                <span style={{ fontSize: '14px', width: '120px' }}>{currentStatus}</span>
                <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>音量</span>
                  <Progress 
                    type="line" 
                    percent={volume} 
                    size="small" 
                    strokeColor="#fff" 
                    trailColor="rgba(255,255,255,0.3)" 
                    style={{ width: '100px' }}
                    onChange={handleVolumeChange}
                  />
                </div>
                <Button 
                  type="text" 
                  icon={<FullscreenOutlined style={{ color: '#fff' }} />}
                  onClick={toggleFullscreen}
                />
                <Button 
                  type="text" 
                  icon={<ReloadOutlined style={{ color: '#fff' }} />}
                  onClick={() => loadHlsStream(hlsUrl.trim())}
                />
              </Space>
            </div>
          )}
        </div>
        
        {/* 控制栏 */}
        <div style={{ paddingTop: '16px', paddingBottom: '8px' }}>
          <Space size="middle" align="center" wrap>
            <div style={{ flex: 1, minWidth: '500px' }}>
              <Input.Group compact>
                <Input
                  style={{ width: 'calc(100% - 80px)' }}
                  value={hlsUrl}
                  onChange={(e) => setHlsUrl(e.target.value)}
                  placeholder="输入 HLS 流地址 (.m3u8)"
                />
                <Button type="primary" onClick={() => loadHlsStream(hlsUrl.trim())}>
                  加载
                </Button>
              </Input.Group>
            </div>
            
            <Space size="small">
              <Button 
                type={isPlaying ? "default" : "primary"}
                icon={isPlaying ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
                onClick={togglePlayPause}
              >
                {isPlaying ? '暂停' : '播放'}
              </Button>
              <Button 
                icon={isFullscreen ? <FullscreenExitOutlined /> : <FullscreenOutlined />}
                onClick={toggleFullscreen}
              >
                {isFullscreen ? '退出全屏' : '全屏'}
              </Button>
              <Button 
                icon={<ReloadOutlined />}
                onClick={() => loadHlsStream(hlsUrl.trim())}
              >
                刷新
              </Button>
            </Space>
          </Space>
        </div>
      </Card>
      
      {/* 信息面板 */}
      <Card title="播放器信息" style={{ borderRadius: '8px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
          <div>
            <h3 style={{ fontSize: '16px', marginBottom: '12px', fontWeight: '500' }}>播放状态</h3>
            <div style={{ lineHeight: '1.8' }}>
              <p><strong>HLS 支持:</strong> {hlsSupport}</p>
              <p><strong>当前状态:</strong> {currentStatus}</p>
              <p><strong>缓冲进度:</strong> {bufferProgress}%</p>
              <p><strong>音量:</strong> {volume}%</p>
            </div>
          </div>
          <div>
            <h3 style={{ fontSize: '16px', marginBottom: '12px', fontWeight: '500' }}>使用说明</h3>
            <ul style={{ lineHeight: '1.8', paddingLeft: '20px' }}>
              <li>可以使用默认的测试 HLS 流，也可以输入自定义的 .m3u8 地址</li>
              <li>播放器支持常见的播放控制：暂停/播放、音量调节、进度控制等</li>
              <li>如果浏览器原生支持 HLS，将使用原生播放方式</li>
              <li>否则将自动使用 hls.js 库进行播放</li>
              <li>快捷键：空格(播放/暂停)，Ctrl+F(全屏切换)</li>
            </ul>
          </div>
        </div>
      </Card>
      
      <div style={{ marginTop: '32px', textAlign: 'center', fontSize: '12px', color: '#999' }}>
        <p>React HLS 播放器示例 | 使用 hls.js 和 Ant Design 构建</p>
      </div>
    </div>
  );
};

export default HlsPlayer;