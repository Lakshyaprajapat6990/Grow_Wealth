const express = require('express');
const {
  getProfile,
  getDirectTeam,
  getAllTeam,
  getDashboardSummary,
  getMyRankStatus,
  getMySalaryStatus,
  dismissSalaryPopup,
  dismissSalaryTier2Popup,
  dismissRankPopup,
  dismissCustomPopup,
  dismissWeeklyDirectNotice,
} = require('../controllers/userController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/dashboard/summary', protect, getDashboardSummary);
router.post('/salary-popup/dismiss', protect, dismissSalaryPopup);
router.post('/salary-tier2-popup/dismiss', protect, dismissSalaryTier2Popup);
router.post('/rank-popup/dismiss', protect, dismissRankPopup);
router.post('/custom-popup/dismiss', protect, dismissCustomPopup);
router.post('/weekly-direct-notice/dismiss', protect, dismissWeeklyDirectNotice);
router.get('/rank-status', protect, getMyRankStatus);
router.get('/salary-status', protect, getMySalaryStatus);
router.get('/direct-team/:userId', protect, getDirectTeam);
router.get('/all-team/:userId', protect, getAllTeam);
router.get('/:userId', protect, getProfile);

module.exports = router;
