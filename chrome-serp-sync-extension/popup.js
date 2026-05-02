const setStatus = (message) => {
  document.getElementById('status').textContent = message;
};

const sendMessageToActiveTab = async (message) => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) {
    throw new Error('找不到当前标签页');
  }

  return chrome.tabs.sendMessage(tab.id, message);
};

document.getElementById('sync-page').addEventListener('click', async () => {
  setStatus('同步当前页中...');
  try {
    const response = await sendMessageToActiveTab({ type: 'SYNC_CURRENT_SERP' });
    setStatus(response?.message || '同步完成');
  } catch (error) {
    setStatus(`失败：${error?.message || '请确认当前标签是 Google 搜索页，并刷新页面'}`);
  }
});

document.getElementById('start-queue').addEventListener('click', async () => {
  setStatus('启动队列中...');
  try {
    const response = await sendMessageToActiveTab({ type: 'START_SERP_QUEUE' });
    setStatus(response?.message || '队列已启动');
  } catch (error) {
    setStatus(`失败：${error?.message || '请确认当前标签是 Google 搜索页，并刷新页面'}`);
  }
});

document.getElementById('stop-queue').addEventListener('click', async () => {
  setStatus('停止队列中...');
  try {
    const response = await sendMessageToActiveTab({ type: 'STOP_SERP_QUEUE' });
    setStatus(response?.message || '队列已停止');
  } catch (error) {
    setStatus(`失败：${error?.message || '请确认当前标签是 Google 搜索页，并刷新页面'}`);
  }
});
